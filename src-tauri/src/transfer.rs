mod actions;
mod payload;
pub mod queue;
use librqbit::{
    dht::Id20,
    torrent_from_bytes, AddTorrent, AddTorrentOptions, AddTorrentResponse, ByteBuf, ManagedTorrent,
    DhtSessionConfig, ListenerOptions, Magnet, MseMode, Session, SessionOptions,
    SessionPersistenceConfig, TorrentMetaV1Info, TorrentStatsState,
};
use serde::Serialize;
use std::{
    collections::{HashMap, HashSet},
    fs::{File, Metadata},
    io,
    net::SocketAddr,
    path::{Component, Path, PathBuf},
    sync::Arc,
    time::Duration,
};
use tauri::{Emitter, State, Url};
use tokio::{fs, sync::Mutex};

const MAX_METADATA: u64 = 16 * 1024 * 1024;
const MAGNET_TIMEOUT: Duration = Duration::from_secs(25);

#[derive(Clone)]
struct MagnetMetadata {
    bytes: Vec<u8>,
    peers: Option<Vec<SocketAddr>>,
}

pub struct Library {
    session: Arc<Session>,
    pub network_warning: Option<String>,
    store: std::sync::Mutex<queue::Store>,
    state: PathBuf,
    mutations: Mutex<()>,
    recheck_errors: std::sync::Mutex<HashMap<String, String>>,
    /// Torrents with a recheck in flight. The scan runs without the `mutations` lock, so this
    /// is what keeps a second recheck, a removal and the scheduler away from them.
    rechecking: std::sync::Mutex<HashSet<String>>,
    /// Journalled rechecks from a previous run, waiting for `recover_rechecks`.
    pending_recovery: std::sync::Mutex<Vec<String>>,
    magnet_preview: Mutex<Option<(Url, MagnetMetadata)>>,
    _profile_lock: File,
}

impl Library {
    pub async fn new(output: PathBuf, state: PathBuf) -> Result<Self, String> {
        fs::create_dir_all(&output).await.map_err(message)?;
        fs::create_dir_all(&state).await.map_err(message)?;
        let profile_lock = File::options()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(state.join("session.lock"))
            .map_err(message)?;
        profile_lock.try_lock().map_err(|error| {
            format!("Не удалось открыть профиль Frost для записи. {error}")
        })?;
        let mut store = queue::Store::open(&state, &output)?;
        store.prepare_restore(&state)?;
        let limits = store.settings.limits()?;
        let qa = cfg!(feature = "qa-controls") && std::env::var_os("FROST_PROFILE_DIR").is_some();
        let qa_dht_bootstrap = qa
            .then(|| std::fs::read_to_string(state.join("qa-dht-port")).ok())
            .flatten()
            .and_then(|port| port.trim().parse::<u16>().ok())
            .map(|port| vec![format!("127.0.0.1:{port}")]);
        let mut ports = if cfg!(test) { 0..0 } else if qa { 41000..41100 } else { 49160..49260 };
        let mut port = ports.next();
        let mut enable_dht = !cfg!(test);
        let mut persist_dht = true;
        let mut recovered_session = false;
        let mut warnings: Vec<String> = std::mem::take(&mut store.warnings);
        let session = loop {
            let options = SessionOptions {
                ipv4_only: qa_dht_bootstrap.is_some(),
                dht: enable_dht.then(|| DhtSessionConfig {
                    bootstrap_addrs: qa_dht_bootstrap.clone(),
                    persistence: persist_dht.then(|| librqbit::dht::DhtPersistenceConfig {
                        config_filename: Some(state.join("dht.json")),
                        ..Default::default()
                    }),
                    ..Default::default()
                }),
                listen: port.map(|port| ListenerOptions {
                    listen_addr: ([0, 0, 0, 0], port).into(),
                    ..Default::default()
                }),
                disable_local_service_discovery: true,
                mse_mode: MseMode::Enabled,
                ratelimits: limits,
                fastresume: true,
                persistence: Some(SessionPersistenceConfig::Json { folder: Some(state.clone()) }),
                ..Default::default()
            };
            match Session::new_with_opts(output.clone(), options).await {
                Ok(session) => break session,
                Err(e) if port.is_some() && e.chain().any(|cause| cause.to_string() == "error starting TCP listener") => {
                    port = ports.next();
                    if port.is_some() { continue; }
                    warnings.push("Не удалось открыть входящий TCP-порт. Frost продолжит исходящие подключения к пирам.".into());
                }
                Err(e) if enable_dht && persist_dht && e.to_string() == "error initializing persistent DHT" => {
                    persist_dht = false;
                    warnings.push("Не удалось использовать сохранённую таблицу DHT. Frost попробует подключиться заново.".into());
                }
                Err(e) if enable_dht && !persist_dht && e.to_string() == "error initializing DHT" => {
                    enable_dht = false;
                    warnings.push("DHT недоступна. Для поиска пиров используйте торрент или magnet со своим трекером.".into());
                }
                Err(error) if !recovered_session && error.chain().any(|cause| {
                    cause.to_string() == "error deserializing session database"
                }) => {
                    let stamp = std::time::SystemTime::now()
                        .duration_since(std::time::UNIX_EPOCH).map_err(message)?.as_nanos();
                    let backup = state.join(format!("session.invalid-{stamp}.json"));
                    fs::rename(state.join("session.json"), &backup).await.map_err(|error| {
                        format!("Не удалось сохранить повреждённую сессию Frost. {error}")
                    })?;
                    recovered_session = true;
                    warnings.push(format!(
                        "Сохранённая сессия повреждена. Frost запустился с пустым списком загрузок. Файлы загрузок сохранены. Копия сессии: {}",
                        backup.display()
                    ));
                }
                Err(error) => return Err(format!("Не удалось открыть сессию. {error:#}")),
            }
        };
        let pending = actions::pending_rechecks(&state)?;
        let library = Self {
            network_warning: (!warnings.is_empty()).then(|| warnings.join("\n")),
            rechecking: std::sync::Mutex::new(pending.iter().cloned().collect()),
            pending_recovery: std::sync::Mutex::new(pending),
            recheck_errors: Default::default(), session, store: std::sync::Mutex::new(store), state, mutations: Mutex::default(), magnet_preview: Mutex::new(None),
            _profile_lock: profile_lock,
        };
        library.schedule_locked().await?;
        Ok(library)
    }

    pub async fn stop(&self) {
        let _guard = self.mutations.lock().await;
        crate::desktop::trace_shutdown("library mutation lock acquired");
        self.session.stop().await;
    }

}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Torrent {
    id: String,
    name: String,
    status: &'static str,
    total_bytes: u64,
    downloaded_bytes: u64,
    uploaded_bytes: u64,
    download_bps: u64,
    upload_bps: u64,
    peers: Option<usize>,
    seeds: Option<usize>,
    eta_seconds: Option<u64>,
    ratio: Option<f64>,
    /// Place among the torrents that wait for or use a download slot, which is exactly what
    /// `move_torrent` accepts. `None` for torrents outside the queue (seeding, failed, ...).
    queue_position: Option<usize>,
    /// Order in the saved queue; only used to sort rows.
    #[serde(skip)]
    sort_key: usize,
    error: Option<String>,
}

fn message(error: impl std::fmt::Display) -> String {
    error.to_string()
}

fn parse_id(id: &str) -> Result<Id20, String> {
    if id.len() != 40 || !id.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return Err("Некорректный идентификатор торрента.".into());
    }
    id.parse().map_err(message)
}

fn transfer_estimates(
    downloading: bool,
    remaining: u64,
    download_bps: u64,
    downloaded: u64,
    uploaded: u64,
) -> (Option<u64>, Option<f64>) {
    let eta = (downloading && download_bps > 0).then(|| remaining.div_ceil(download_bps));
    let ratio = (downloaded > 0).then(|| uploaded as f64 / downloaded as f64);
    (eta, ratio)
}

fn snapshot(handle: &ManagedTorrent) -> Torrent {
    let stats = handle.stats();
    let (download_bps, upload_bps, peers) = stats.live.as_ref().map_or((0, 0, None), |live| {
        (
            bytes_per_second(live.download_speed.mbps),
            bytes_per_second(live.upload_speed.mbps),
            Some(live.snapshot.peer_stats.live as usize),
        )
    });
    let status = match stats.state {
        TorrentStatsState::Initializing { .. } => "checking",
        TorrentStatsState::Live if stats.finished => "seeding",
        TorrentStatsState::Live => "downloading",
        TorrentStatsState::Paused => "paused",
        TorrentStatsState::Error => "error",
    };
    let id = handle.info_hash().as_string();
    let (eta_seconds, ratio) = transfer_estimates(
        status == "downloading",
        stats.total_bytes.saturating_sub(stats.progress_bytes),
        download_bps,
        stats.progress_bytes,
        stats.uploaded_bytes,
    );
    Torrent {
        name: handle.name().unwrap_or_else(|| id.clone()),
        id,
        status,
        total_bytes: stats.total_bytes,
        downloaded_bytes: stats.progress_bytes,
        uploaded_bytes: stats.uploaded_bytes,
        download_bps,
        upload_bps,
        peers,
        seeds: None,
        eta_seconds,
        ratio,
        queue_position: None,
        sort_key: handle.id(),
        error: stats.error,
    }
}

#[tauri::command]
pub fn list_torrents(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
) -> Result<Vec<Torrent>, String> {
    crate::desktop::require_window(&window, &["main"])?;
    Ok(library.rows())
}

#[derive(Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Stats {
    download_bps: u64,
    upload_bps: u64,
    downloaded_bytes: u64,
    uploaded_bytes: u64,
    active_downloads: usize,
}

fn bytes_per_second(mib_per_second: f64) -> u64 {
    (mib_per_second * 1_048_576.0) as u64
}

#[tauri::command]
pub fn get_session_stats(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
) -> Result<Stats, String> {
    crate::desktop::require_window(&window, &["main"])?;
    Ok(library.stats(library.active_downloads()))
}

#[derive(Clone, Serialize)]
pub(crate) struct Snapshot {
    torrents: Vec<Torrent>,
    stats: Stats,
}

impl Library {
    pub(crate) fn try_snapshot(&self) -> Option<Snapshot> {
        let _guard = self.mutations.try_lock().ok()?;
        let torrents = self.rows();
        let active_downloads = torrents.iter().filter(|row| row.status == "downloading").count();
        Some(Snapshot { torrents, stats: self.stats(active_downloads) })
    }

    fn stats(&self, active_downloads: usize) -> Stats {
        let snapshot = self.session.stats_snapshot();
        Stats {
            download_bps: bytes_per_second(snapshot.download_speed.mbps),
            upload_bps: bytes_per_second(snapshot.upload_speed.mbps),
            downloaded_bytes: snapshot.counters.fetched_bytes,
            uploaded_bytes: snapshot.counters.uploaded_bytes,
            active_downloads,
        }
    }
}

#[cfg(test)]
mod stats_tests {
    use super::{bytes_per_second, transfer_estimates};

    #[test]
    fn estimates_handle_unknown_values_and_round_eta_up() {
        assert_eq!(transfer_estimates(true, 101, 50, 200, 50), (Some(3), Some(0.25)));
        assert_eq!(transfer_estimates(true, 101, 0, 0, 0), (None, None));
        assert_eq!(transfer_estimates(false, 0, 50, 200, 0), (None, Some(0.0)));
    }

    #[test]
    fn reports_bytes_per_second() {
        assert_eq!(bytes_per_second(0.0), 0);
        assert_eq!(bytes_per_second(0.5), 524_288);
        assert_eq!(bytes_per_second(1.0), 1_048_576);
    }
}

impl Library {
fn rows(&self) -> Vec<Torrent> {
    let mut torrents: Vec<_> = self.session.with_torrents(|entries| {
        entries.map(|(_, handle)| snapshot(handle)).collect()
    });
    for (id, error) in self.recheck_errors.lock().unwrap().iter() {
        if let Some(torrent) = torrents.iter_mut().find(|torrent| torrent.id == *id) {
            torrent.status = "error";
            torrent.error = Some(error.clone());
        } else {
            torrents.push(Torrent {
                id: id.clone(), name: id.clone(), status: "error", total_bytes: 0,
                downloaded_bytes: 0, uploaded_bytes: 0, download_bps: 0, upload_bps: 0,
                peers: None, seeds: None, eta_seconds: None, ratio: None, queue_position: None, sort_key: u32::MAX as usize,
                error: Some(error.clone()),
            });
        }
    }
    self.queue_snapshot(&mut torrents);
    torrents
}
}

#[tauri::command]
pub async fn pause_torrent(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    id: String,
) -> Result<(), String> {
    crate::desktop::require_window(&window, &["main"])?;
    library.set_paused(Some(&id), true).await
}

#[tauri::command]
pub async fn resume_torrent(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    id: String,
) -> Result<(), String> {
    crate::desktop::require_window(&window, &["main"])?;
    library.set_paused(Some(&id), false).await
}

#[tauri::command]
pub fn qa_peer_port(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
) -> Result<u16, String> {
    crate::desktop::require_window(&window, &["main"])?;
    library.session.listen_addr().map(|addr| addr.port()).filter(|_| cfg!(feature = "qa-controls"))
        .ok_or_else(|| "Порт QA недоступен.".into())
}
impl Library {
    pub(crate) fn completed_downloads(&self) -> HashMap<String, Option<String>> {
        self.session.with_torrents(|entries| entries.map(|(_, handle)| {
            let id = handle.info_hash().as_string();
            let completed_here = handle.live().is_some_and(|live|
                live.get_downloaded_bytes() > 0 && live.get_hns().is_some_and(|progress| progress.finished()));
            let name = completed_here.then(|| handle.name().unwrap_or_else(|| id.clone()));
            (id, name)
        }).collect())
    }

    pub fn active_downloads(&self) -> usize {
        self.session.with_torrents(|entries| entries.filter(|(_, handle)| {
            handle.live().and_then(|live| live.get_hns()).is_some_and(|progress| !progress.finished())
        }).count())
    }

    pub async fn set_all_paused(&self, pause: bool) -> Result<(), String> {
        self.set_paused(None, pause).await
    }
}
#[tauri::command]
pub async fn remove_torrent(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    id: String,
    delete_files: bool,
) -> Result<(), String> {
    crate::desktop::require_window(&window, &["main"])?;
    library.remove(&id, delete_files).await
}

#[tauri::command]
pub async fn recheck_torrent(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    id: String,
) -> Result<(), String> {
    crate::desktop::require_window(&window, &["main"])?;
    library.recheck(&id).await
}

#[tauri::command]
pub async fn inspect_torrent(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    source: String,
) -> Result<Preview, String> {
    crate::desktop::require_window(&window, &["main"])?;
    let bytes = if source.get(..7).is_some_and(|scheme| scheme.eq_ignore_ascii_case("magnet:")) {
        resolve_magnet(&library, &source).await?.bytes
    } else {
        read_source(source.into()).await?
    };
    inspect_bytes(&bytes)
}

fn qa_mode() -> bool {
    cfg!(feature = "qa-controls") && std::env::var_os("FROST_PROFILE_DIR").is_some()
}

fn is_disallowed_ipv4(ip: std::net::Ipv4Addr, allow_loopback: bool) -> bool {
    if allow_loopback && ip.is_loopback() {
        return false;
    }
    let octets = ip.octets();
    let is_cgnat = octets[0] == 100 && (octets[1] & 0b1100_0000) == 64;
    ip.is_loopback()
        || ip.is_private()
        || ip.is_link_local()
        || ip.is_unspecified()
        || ip.is_broadcast()
        || ip.is_multicast()
        || ip.is_documentation()
        || is_cgnat
}

fn is_disallowed_ipv6(ip: std::net::Ipv6Addr, allow_loopback: bool) -> bool {
    if allow_loopback && ip.is_loopback() {
        return false;
    }
    if let Some(v4) = ip.to_ipv4_mapped() {
        return is_disallowed_ipv4(v4, allow_loopback);
    }
    let seg0 = ip.segments()[0];
    let is_unique_local = (seg0 & 0xfe00) == 0xfc00;
    let is_link_local = (seg0 & 0xffc0) == 0xfe80;
    ip.is_loopback() || ip.is_unspecified() || ip.is_multicast() || is_unique_local || is_link_local
}

fn validate_tracker_url(raw: &str, allow_loopback: bool) -> Result<(), String> {
    let parsed = Url::parse(raw.trim()).map_err(|_| "Трекер содержит некорректный URL.")?;
    if !matches!(parsed.scheme(), "http" | "https" | "udp") {
        return Err("Трекер использует неподдерживаемый протокол.".into());
    }
    match parsed.host() {
        Some(tauri::Url::Host::Domain(domain)) => {
            let host = domain.trim_end_matches('.').to_ascii_lowercase();
            if !allow_loopback && (host == "localhost" || host.ends_with(".localhost")) {
                return Err("Трекер указывает на локальный адрес.".into());
            }
            Ok(())
        }
        Some(tauri::Url::Host::Ipv4(ip)) => {
            if is_disallowed_ipv4(ip, allow_loopback) {
                return Err("Трекер указывает на локальный или частный адрес.".into());
            }
            Ok(())
        }
        Some(tauri::Url::Host::Ipv6(ip)) => {
            if is_disallowed_ipv6(ip, allow_loopback) {
                return Err("Трекер указывает на локальный или частный адрес.".into());
            }
            Ok(())
        }
        None => Err("Трекер не содержит адрес хоста.".into()),
    }
}

fn validate_torrent_trackers(bytes: &[u8], allow_loopback: bool) -> Result<(), String> {
    let metainfo = torrent_from_bytes(bytes).map_err(message)?;
    for tracker in metainfo
        .announce
        .iter()
        .chain(metainfo.announce_list.iter().flatten())
    {
        let raw = std::str::from_utf8(tracker.as_ref())
            .map_err(|_| "Трекер содержит некорректную кодировку URL.")?;
        if raw.trim().is_empty() {
            continue;
        }
        validate_tracker_url(raw, allow_loopback)?;
    }
    Ok(())
}

fn magnet_url(source: &str) -> Result<Url, String> {
    magnet_url_with_policy(source, qa_mode())
}

fn magnet_url_with_policy(source: &str, allow_loopback: bool) -> Result<Url, String> {
    let source = source.trim();
    if source.len() > 16_384 {
        return Err("Magnet-ссылка слишком длинная.".into());
    }
    let mut url = Url::parse(source).map_err(|_| "Некорректная magnet-ссылка.")?;
    if url.scheme() != "magnet" {
        return Err("Введите magnet-ссылку.".into());
    }
    // Frost applies file selection after inspecting metadata and strips webseed/source
    // parameters so untrusted links cannot trigger arbitrary HTTP/file fetches.
    let params: Vec<_> = url
        .query_pairs()
        .filter(|(key, _)| !matches!(key.as_ref(), "so" | "ws" | "xs" | "as"))
        .map(|(key, value)| (key.into_owned(), value.into_owned()))
        .collect();
    for (key, value) in &params {
        if key == "tr" {
            validate_tracker_url(value, allow_loopback)?;
        }
    }
    url.query_pairs_mut().clear().extend_pairs(params);
    let magnet = Magnet::parse(url.as_str()).map_err(|_| "Не удалось прочитать magnet-ссылку.")?;
    if magnet.as_id20().is_none() {
        return Err("Magnet-ссылка должна содержать идентификатор BitTorrent v1.".into());
    }
    Ok(url)
}

async fn resolve_magnet(library: &Library, source: &str) -> Result<MagnetMetadata, String> {
    let url = magnet_url(source)?;
    if library.session.get_dht().is_none() && !url.query_pairs().any(|(key, value)|
        key == "tr" && Url::parse(&value).is_ok_and(|tracker|
            matches!(tracker.scheme(), "http" | "https" | "udp") && tracker.has_host()))
    {
        return Err("DHT недоступна. Используйте magnet-ссылку с трекером HTTP, HTTPS или UDP.".into());
    }
    let mut cache = library.magnet_preview.lock().await;
    if let Some((cached_url, metadata)) = cache.as_ref() {
        if *cached_url == url {
            return Ok(metadata.clone());
        }
    }
    let task = library.session.add_torrent(
        AddTorrent::from_url(url.as_str()),
        Some(AddTorrentOptions { list_only: true, ..Default::default() }),
    );
    let response = tokio::time::timeout(MAGNET_TIMEOUT, task).await
        .map_err(|_| "Не удалось получить метаданные за 25 секунд. Попробуйте ещё раз.")?
        .map_err(|error| format!("Не удалось получить метаданные. {error:#}"))?;
    let metadata = match response {
        AddTorrentResponse::ListOnly(data) => MagnetMetadata {
            bytes: data.torrent_bytes.to_vec(),
            peers: (!data.info.info().private).then_some(data.seen_peers),
        },
        AddTorrentResponse::AlreadyManaged(..) => return Err("Этот торрент уже есть в библиотеке.".into()),
        AddTorrentResponse::Added(..) => return Err("Не удалось получить предпросмотр.".into()),
    };
    if metadata.bytes.len() as u64 > MAX_METADATA {
        return Err("Метаданные торрента превышают 16 МиБ.".into());
    }
    inspect_bytes(&metadata.bytes)?;
    *cache = Some((url, metadata.clone()));
    Ok(metadata)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct TorrentFile {
    index: usize,
    path: String,
    size_bytes: u64,
    downloaded_bytes: u64,
    selected: bool,
}

#[derive(Serialize)]
pub struct Preview {
    id: String,
    name: String,
    files: Vec<TorrentFile>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Details {
    torrent: Torrent,
    files: Vec<TorrentFile>,
    download_dir: PathBuf,
}

impl Library {
    fn torrent_handle(&self, id: &str) -> Result<Arc<ManagedTorrent>, String> {
        self.session
            .get(parse_id(id)?.into())
            .ok_or_else(|| "Торрент не найден.".into())
    }

    fn details(&self, id: &str) -> Result<Details, String> {
        let handle = self.torrent_handle(id)?;
        let torrent = self
            .rows()
            .into_iter()
            .find(|row| row.id == handle.info_hash().as_string())
            .ok_or("Торрент не найден.")?;
        let stats = handle.stats();
        let mut files = torrent_files(&handle)?;
        let selection = handle
            .only_files()
            .map(|items| items.into_iter().collect::<HashSet<_>>());
        for file in &mut files {
            if let Some(selection) = &selection {
                file.selected = selection.contains(&file.index);
            }
            let raw_progress = stats.file_progress.get(file.index).copied().unwrap_or(0);
            file.downloaded_bytes = if torrent.status == "seeding" && file.selected {
                file.size_bytes
            } else {
                raw_progress.min(file.size_bytes)
            };
        }
        Ok(Details {
            torrent,
            files,
            download_dir: handle.output_folder().to_owned(),
        })
    }

    async fn set_selection(&self, id: &str, selected_files: Vec<usize>) -> Result<Option<String>, String> {
        let _guard = self.mutations.lock().await;
        let handle = self.torrent_handle(id)?;
        let id = handle.info_hash().as_string();
        if self.rechecking.lock().unwrap().contains(&id)
            || self.state.join(format!("{id}.recheck")).try_exists().map_err(message)?
            || matches!(handle.stats().state, TorrentStatsState::Initializing { .. })
        {
            return Err("Дождитесь завершения проверки файлов.".into());
        }
        let selection = selected_indices(&torrent_files(&handle)?, Some(selected_files))?;
        if handle.only_files().as_ref() == Some(&selection) {
            return Ok(None);
        }
        let selection = selection.into_iter().collect();
        // Apply the selection off the network. The scheduler restores the user's
        // pause intent and enforces the active limit after the save or rollback.
        if matches!(handle.stats().state, TorrentStatsState::Live) {
            self.session.pause(&handle).await.map_err(message)?;
        }
        let save = self.session.update_only_files(&handle, &selection).await;
        let scheduling_error = self.schedule_locked().await.err();
        save.map_err(|error| format!("Не удалось изменить выбор файлов. {error:#}"))?;
        Ok(scheduling_error)
    }
}

fn torrent_files(handle: &ManagedTorrent) -> Result<Vec<TorrentFile>, String> {
    let bytes = handle.with_metadata(|metadata| metadata.torrent_bytes.clone()).map_err(message)?;
    Ok(inspect_bytes(&bytes)?.files)
}

#[tauri::command]
pub async fn get_torrent_details(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    id: String,
) -> Result<Details, String> {
    crate::desktop::require_window(&window, &["main"])?;
    let _guard = library.mutations.lock().await;
    library.details(&id)
}

#[tauri::command]
pub async fn set_file_priority(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    id: String,
    selected_files: Vec<usize>,
) -> Result<(), String> {
    crate::desktop::require_window(&window, &["main"])?;
    if let Some(error) = library.set_selection(&id, selected_files).await? {
        let _ = app.emit_to("main", "frost://error", error);
    }
    Ok(())
}

#[tauri::command]
pub async fn open_download_folder(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    id: String,
) -> Result<(), String> {
    crate::desktop::require_window(&window, &["main"])?;
    let _guard = library.mutations.lock().await;
    let handle = library.torrent_handle(&id)?;
    let path = handle.output_folder().to_owned();
    let directories = payload::Payload::open(&path, &handle.info_hash().as_string(), &[], false)?;
    let (send, receive) = tokio::sync::oneshot::channel();
    // Tauri's Windows UI thread is initialized as a COM STA by the webview.
    app.run_on_main_thread(move || {
        let result = open_folder_in_shell(&path);
        drop(directories);
        let _ = send.send(result);
    }).map_err(message)?;
    receive.await.map_err(message)?
}

fn open_folder_in_shell(path: &Path) -> Result<(), String> {
    use std::os::windows::ffi::OsStrExt;
    use std::path::Prefix;
    use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};

    // Explorer expects DOS or UNC syntax for ordinary-length paths.
    let mut components = path.components();
    let mut shell_path = match components.next() {
        Some(Component::Prefix(prefix)) => match prefix.kind() {
            Prefix::VerbatimDisk(letter) => Some(PathBuf::from(format!("{}:\\", char::from(letter)))),
            Prefix::VerbatimUNC(server, share) => {
                let mut unc = std::ffi::OsString::from(r"\\");
                unc.push(server);
                unc.push(r"\");
                unc.push(share);
                Some(PathBuf::from(unc))
            }
            _ => None,
        },
        _ => None,
    };
    let parts = components.filter(|part| *part != Component::RootDir);
    if !parts.clone().all(|part| matches!(part, Component::Normal(name)
        if name.to_str().is_some_and(valid_component)))
    {
        shell_path = None;
    }
    if let Some(shell_path) = &mut shell_path {
        for part in parts {
            shell_path.push(part);
        }
    }
    let path = shell_path
        .as_deref()
        .filter(|path| path.as_os_str().encode_wide().count() < 260)
        .unwrap_or(path);
    let path: Vec<u16> = path.as_os_str().encode_wide().chain(Some(0)).collect();
    let open: Vec<u16> = "open\0".encode_utf16().collect();
    // SAFETY: the validated directory path is NUL-terminated and lives through the call.
    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            open.as_ptr(),
            path.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        )
    };
    if result as isize <= 32 {
        return Err(format!("Не удалось открыть папку загрузки. Код Windows: {}.", result as isize));
    }
    Ok(())
}

async fn read_source(path: PathBuf) -> Result<Vec<u8>, String> {
    if !is_local_disk_path(&path)
        || !path
            .extension()
            .and_then(|ext| ext.to_str())
            .is_some_and(|ext| ext.eq_ignore_ascii_case("torrent"))
    {
        return Err("Выберите локальный файл .torrent.".into());
    }

    tokio::task::spawn_blocking(move || {
        use std::io::Read;
        let mut options = std::fs::OpenOptions::new();
        options.read(true);
        #[cfg(windows)]
        {
            use std::os::windows::fs::OpenOptionsExt;
            use windows_sys::Win32::Storage::FileSystem::FILE_FLAG_OPEN_REPARSE_POINT;
            options.custom_flags(FILE_FLAG_OPEN_REPARSE_POINT);
        }
        let file = options.open(&path).map_err(message)?;
        let metadata = file.metadata().map_err(message)?;
        #[cfg(windows)]
        {
            use std::os::windows::fs::MetadataExt;
            use windows_sys::Win32::Storage::FileSystem::FILE_ATTRIBUTE_REPARSE_POINT;
            if metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0 {
                return Err("Источник не должен быть ссылкой или точкой повторной обработки.".into());
            }
        }
        if !metadata.is_file() {
            return Err("Источник должен быть обычным файлом.".into());
        }
        let mut bytes = Vec::new();
        file.take(MAX_METADATA + 1)
            .read_to_end(&mut bytes)
            .map_err(message)?;
        if bytes.len() as u64 > MAX_METADATA {
            return Err("Файл .torrent превышает 16 МиБ.".into());
        }
        Ok(bytes)
    })
    .await
    .map_err(message)?
}

fn inspect_bytes(bytes: &[u8]) -> Result<Preview, String> {
    let metainfo = torrent_from_bytes(bytes)
        .map_err(|error| format!("Не удалось прочитать .torrent. {error}"))?;
    let id = metainfo.info_hash.as_string();
    let name = metainfo.info.data.name.as_ref()
        .and_then(|name| std::str::from_utf8(name.as_ref()).ok())
        .filter(|name| !name.is_empty())
        .unwrap_or(&id)
        .to_owned();
    let files = validated_files(metainfo.info.data)?;
    Ok(Preview { id, name, files })
}

fn selected_indices(files: &[TorrentFile], selection: Option<Vec<usize>>) -> Result<Vec<usize>, String> {
    let available: HashSet<_> = files.iter().map(|file| file.index).collect();
    let mut selection = selection.unwrap_or_else(|| files.iter().map(|file| file.index).collect());
    if selection.is_empty() {
        return Err("Выберите хотя бы один файл.".into());
    }
    if selection.iter().any(|index| !available.contains(index)) {
        return Err("Выбор содержит файл, которого нет в торренте.".into());
    }
    selection.sort_unstable();
    selection.dedup();
    Ok(selection)
}

#[tauri::command]
pub async fn add_torrent(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    path: PathBuf,
    download_dir: Option<PathBuf>,
    selected_files: Option<Vec<usize>>,
    expected_id: Option<String>,
) -> Result<Torrent, String> {
    crate::desktop::require_window(&window, &["main"])?;
    let bytes = read_source(path).await?;
    add_bytes(&library, bytes, download_dir, selected_files, expected_id, None).await
}

#[tauri::command]
pub async fn add_magnet(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    magnet: String,
    download_dir: Option<PathBuf>,
    selected_files: Option<Vec<usize>>,
    expected_id: Option<String>,
) -> Result<Torrent, String> {
    crate::desktop::require_window(&window, &["main"])?;
    let metadata = resolve_magnet(&library, &magnet).await?;
    add_bytes(&library, metadata.bytes, download_dir, selected_files, expected_id, metadata.peers).await
}

async fn add_bytes(
    library: &Library,
    bytes: Vec<u8>,
    download_dir: Option<PathBuf>,
    selected_files: Option<Vec<usize>>,
    expected_id: Option<String>,
    initial_peers: Option<Vec<SocketAddr>>,
) -> Result<Torrent, String> {
    let preview = inspect_bytes(&bytes)?;
    validate_torrent_trackers(&bytes, qa_mode())?;
    if expected_id.as_ref().is_some_and(|id| *id != preview.id) {
        return Err("Торрент изменился. Откройте его снова.".into());
    }
    let hash = parse_id(&preview.id)?;
    let only_files = selected_indices(&preview.files, selected_files)?;
    let root = download_dir.unwrap_or_else(|| library.settings().download_dir);
    let _guard = library.mutations.lock().await;
    if library.session.get(hash.into()).is_some()
        || library.state.join(format!("{}.recheck", preview.id)).try_exists().map_err(message)? {
        return Err("Этот торрент уже есть в библиотеке.".into());
    }
    let dir = reserve_output(&root, &preview.id).await.map_err(message)?;
    let Some(output_folder) = dir.to_str() else {
        let _ = fs::remove_dir(&dir).await;
        return Err("Не удалось прочитать путь к папке загрузки.".into());
    };
    if let Err(error) = library.store.lock().unwrap().insert(&preview.id, false) {
        let _ = std::fs::remove_dir(&dir);
        return Err(error);
    }
    let result = library.session.add_torrent(AddTorrent::from_bytes(bytes), Some(AddTorrentOptions {
        paused: true,
        output_folder: Some(output_folder.to_owned()),
        only_files: Some(only_files),
        initial_peers,
        ..Default::default()
    })).await;
    match result {
        Ok(AddTorrentResponse::Added(_, handle)) => {
            library.schedule_locked().await?;
            library.rows().into_iter().find(|row| row.id == handle.info_hash().as_string()).ok_or_else(|| "Торрент отсутствует в библиотеке.".into())
        }
        Ok(_) => {
            library.store.lock().unwrap().remove(&preview.id)?;
            let _ = fs::remove_dir(&dir).await;
            Err("Движок не добавил торрент.".into())
        }
        Err(error) => {
            library.store.lock().unwrap().remove(&preview.id)?;
            let _ = fs::remove_dir(&dir).await;
            Err(format!("Не удалось добавить торрент. {error:#}"))
        }
    }
}

async fn reserve_output(root: &Path, hash: &str) -> io::Result<PathBuf> {
    if !is_local_disk_path(root) {
        return Err(io::Error::new(io::ErrorKind::InvalidInput, "Выберите существующую папку загрузки."));
    }
    if !is_regular_directory(&fs::symlink_metadata(root).await?) {
        return Err(io::Error::new(io::ErrorKind::InvalidInput, "Папка загрузки должна быть обычным каталогом."));
    }
    let root = fs::canonicalize(root).await?;
    for index in 0..10_000 {
        let dir = if index == 0 { root.join(hash) } else { root.join(format!("{hash}-{index}")) };
        match fs::create_dir(&dir).await {
            Ok(()) => return Ok(dir),
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {}
            Err(error) => return Err(error),
        }
    }
    Err(io::Error::new(io::ErrorKind::AlreadyExists, "Не удалось выделить папку загрузки."))
}

pub(crate) fn is_local_disk_path(path: &Path) -> bool {
    if !path.is_absolute() || path.components().any(|part| part == Component::ParentDir) {
        return false;
    }
    #[cfg(windows)]
    {
        use std::path::Prefix;
        matches!(
            path.components().next(),
            Some(Component::Prefix(prefix))
                if matches!(prefix.kind(), Prefix::Disk(_) | Prefix::VerbatimDisk(_))
        )
    }
    #[cfg(not(windows))]
    {
        true
    }
}

fn is_regular_directory(metadata: &Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        const REPARSE_POINT: u32 = 0x400;
        if metadata.file_attributes() & REPARSE_POINT != 0 {
            return false;
        }
    }
    metadata.is_dir()
}

fn validated_files(info: TorrentMetaV1Info<ByteBuf<'_>>) -> Result<Vec<TorrentFile>, String> {
    let info = info.validate().map_err(message)?;
    let mut files = HashSet::new();
    let mut folders = HashSet::new();
    let mut preview = Vec::new();
    for (index, entry) in info.iter_file_details().enumerate() {
        let parts = entry.filename.iter_components_bytes()
            .map(std::str::from_utf8).collect::<Result<Vec<_>, _>>().map_err(message)?;
        if entry.attrs().symlink || entry.symlink_path.is_some()
            || parts.is_empty() || parts.iter().any(|part| !valid_component(part))
        {
            return Err("Торрент содержит недопустимый путь.".into());
        }
        let relative_path = parts.join("/");
        let path = relative_path.to_uppercase();
        if folders.contains(&path) || !files.insert(path.clone()) {
            return Err("Торрент содержит конфликтующие пути.".into());
        }
        for (offset, _) in path.match_indices('/') {
            let folder = &path[..offset];
            if files.contains(folder) {
                return Err("Торрент содержит конфликтующие пути.".into());
            }
            folders.insert(folder.to_owned());
        }
        if !entry.attrs().padding {
            preview.push(TorrentFile { index, path: relative_path, size_bytes: entry.len, downloaded_bytes: 0, selected: true });
        }
    }
    if preview.is_empty() { return Err("Торрент не содержит файлов.".into()); }
    Ok(preview)
}

fn valid_component(name: &str) -> bool {
    if name.is_empty() || name.ends_with([' ', '.'])
        || name.chars().any(|c| c.is_control() || "<>:\"/\\|?*".contains(c))
    {
        return false;
    }
    let stem = name.split('.').next().unwrap_or_default().trim_end().to_ascii_uppercase();
    if matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$") {
        return false;
    }
    !stem.strip_prefix("COM").or_else(|| stem.strip_prefix("LPT"))
        .is_some_and(|port| matches!(port, "1"|"2"|"3"|"4"|"5"|"6"|"7"|"8"|"9"|"¹"|"²"|"³"))
}

#[cfg(test)]
mod tests {
    use super::{magnet_url, parse_id, selected_indices, valid_component, Library, TorrentFile};

    #[test]
    fn magnet_keeps_the_tracker_and_ignores_untrusted_file_ranges() {
        let id = "0123456789012345678901234567890123456789";
        let source = format!("magnet:?xt=urn:btih:{id}&tr=http%3A%2F%2F127.0.0.1%2Fannounce&so=0-18446744073709551615&ws=http%3A%2F%2F127.0.0.1%2Fseed");
        let parsed = super::magnet_url_with_policy(&source, true).unwrap();
        assert!(parsed.query_pairs().any(|(key, value)| key == "tr" && value == "http://127.0.0.1/announce"));
        assert!(!parsed.query_pairs().any(|(key, _)| matches!(key.as_ref(), "so" | "ws")));
        assert!(super::magnet_url_with_policy(&source, false).is_err());
        assert!(magnet_url(&format!("magnet:?xt=urn:btih:{id}")).is_ok());
        assert!(magnet_url("magnet:?dn=trackerless").is_err());
        assert!(magnet_url("https://example.com/torrent").is_err());
    }

    #[test]
    fn rejects_private_link_local_and_file_trackers() {
        for bad in [
            "http://127.0.0.1:8080/announce",
            "http://localhost/announce",
            "http://169.254.169.254/latest/meta-data/",
            "http://10.0.0.1/announce",
            "http://192.168.1.1/announce",
            "http://[::1]/announce",
            "http://[fe80::1]/announce",
            "file:///C:/Windows/win.ini",
        ] {
            assert!(super::validate_tracker_url(bad, false).is_err(), "{bad}");
        }
        for good in [
            "https://tracker.example.org:443/announce",
            "udp://tracker.example.org:6969/announce",
        ] {
            assert!(super::validate_tracker_url(good, false).is_ok(), "{good}");
        }
    }

    #[test]
    fn selects_engine_indices_even_when_padding_is_hidden() {
        let files = [
            TorrentFile { index: 0, path: "a.bin".into(), size_bytes: 1, downloaded_bytes: 0, selected: true },
            TorrentFile { index: 2, path: "b.bin".into(), size_bytes: 2, downloaded_bytes: 0, selected: true },
        ];
        assert_eq!(selected_indices(&files, None).unwrap(), [0, 2]);
        assert_eq!(selected_indices(&files, Some(vec![2, 2])).unwrap(), [2]);
        assert!(selected_indices(&files, Some(vec![])).is_err());
        assert!(selected_indices(&files, Some(vec![1])).is_err());
    }

    #[test]
    fn file_selection_is_reported_persisted_and_restored_after_a_save_error() {
        let nonce = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let root = std::env::temp_dir().join(format!("frost-selection-{}-{nonce}", std::process::id()));
        let state = root.join("state");
        let output = root.join("downloads");
        tauri::async_runtime::block_on(async {
            let library = Library::new(output.clone(), state.clone()).await.unwrap();
            let bytes = b"d4:infod5:filesld6:lengthi16384e4:pathl1:aeed6:lengthi16384e4:pathl1:beee4:name5:group12:piece lengthi16384e6:pieces40:xxxxxxxxxxxxxxxxxxxxyyyyyyyyyyyyyyyyyyyyee";
            let torrent = super::add_bytes(&library, bytes.to_vec(), None, Some(vec![0]), None, None)
                .await
                .unwrap();
            let handle = library.torrent_handle(&torrent.id).unwrap();
            handle.wait_until_initialized().await.unwrap();
            library.set_paused(Some(&torrent.id), true).await.unwrap();

            assert!(library.set_selection(&torrent.id, vec![]).await.is_err());
            assert!(library.set_selection(&torrent.id, vec![2]).await.is_err());
            let blocked_save = state.join("session.json.tmp");
            std::fs::create_dir(&blocked_save).unwrap();
            assert!(library.set_selection(&torrent.id, vec![1]).await.is_err());
            assert_eq!(handle.only_files(), Some(vec![0]));
            std::fs::remove_dir(blocked_save).unwrap();

            assert_eq!(library.set_selection(&torrent.id, vec![1, 1]).await.unwrap(), None);
            let details = library.details(&torrent.id).unwrap();
            assert_eq!(details.torrent.status, "paused");
            assert_eq!(details.download_dir, handle.output_folder());
            assert!(!details.files[0].selected);
            assert!(details.files[1].selected);
            let snapshot = serde_json::to_value(library.try_snapshot().unwrap()).unwrap();
            assert_eq!(snapshot["torrents"][0]["id"], torrent.id);
            assert_eq!(snapshot["stats"]["activeDownloads"], 0);
            library.stop().await;
            drop(handle);
            drop(library);

            let reopened = Library::new(output, state).await.unwrap();
            let details = reopened.details(&torrent.id).unwrap();
            assert!(!details.files[0].selected);
            assert!(details.files[1].selected);
            reopened.stop().await;
        });
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn profile_can_be_reopened_after_its_owner_exits() {
        let nonce = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
        let root = std::env::temp_dir().join(format!("frost-profile-{}-{nonce}", std::process::id()));
        let output = root.join("downloads");
        let state = root.join("state");
        tauri::async_runtime::block_on(async {
            let first = Library::new(output.clone(), state.clone()).await.unwrap();
            assert!(Library::new(output.clone(), state.clone()).await.is_err());
            first.stop().await;
            drop(first);
            let second = Library::new(output.clone(), state.clone()).await.unwrap();
            second.stop().await;
        });
        std::fs::remove_file(state.join("frost.sqlite3")).unwrap();
        std::fs::remove_file(state.join("session.lock")).unwrap();
        std::fs::remove_dir(output).unwrap();
        std::fs::remove_dir(state).unwrap();
        std::fs::remove_dir(root).unwrap();
    }

    #[test]
    fn starts_with_a_backup_of_an_unreadable_engine_session() {
        let nonce = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
        let root = std::env::temp_dir().join(format!("frost-corrupt-{}-{nonce}", std::process::id()));
        let state = root.join("state");
        std::fs::create_dir_all(&state).unwrap();
        let broken = [0; 478];
        std::fs::write(state.join("session.json"), broken).unwrap();
        tauri::async_runtime::block_on(async {
            let library = Library::new(root.join("downloads"), state.clone()).await.unwrap();
            let warning = library.network_warning.as_deref().unwrap();
            let backup = warning.rsplit_once("Копия сессии: ").unwrap().1;
            assert_eq!(std::fs::read(backup).unwrap(), broken);
            library.stop().await;
        });
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn bulk_controls_include_checking_torrents_and_are_idempotent() {
        let nonce = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
        let root = std::env::temp_dir().join(format!("frost-bulk-{}-{nonce}", std::process::id()));
        tauri::async_runtime::block_on(async {
            let library = Library::new(root.join("downloads"), root.join("state")).await.unwrap();
            library.set_all_paused(true).await.unwrap();
            let mut ids = Vec::new();
            for name in ["one", "two"] {
                let metadata = format!("d4:infod6:lengthi3e4:name3:{name}12:piece lengthi16384e6:pieces20:xxxxxxxxxxxxxxxxxxxxee");
                let transfer = super::add_bytes(&library, metadata.into_bytes(), None, None, None, None).await.unwrap();
                ids.push(super::parse_id(&transfer.id).unwrap());
            }
            for id in &ids { library.session.get((*id).into()).unwrap().wait_until_initialized().await.unwrap(); }
            for pause in [true, true, false, false] {
                library.set_all_paused(pause).await.unwrap();
                assert_eq!(library.active_downloads(), if pause { 0 } else { 2 });
                for id in &ids {
                    let handle = library.session.get((*id).into()).unwrap();
                    assert_eq!(matches!(handle.stats().state, super::TorrentStatsState::Paused), pause);
                }
            }
            library.stop().await;
        });
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn parses_hex_infohash_and_rejects_other_identifiers() {
        let id = "AB0123456789AB0123456789AB0123456789AB01";
        assert_eq!(parse_id(id).unwrap().as_string(), id.to_ascii_lowercase());
        for invalid in ["12", "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567",
            "gb0123456789ab0123456789ab0123456789ab01",
            " ab0123456789ab0123456789ab0123456789ab0"] {
            assert!(parse_id(invalid).is_err(), "{invalid:?}");
        }
    }

    #[test]
    fn rejects_ambiguous_and_reserved_windows_components() {
        for name in ["", ".", "..", "a/b", "a\\b", "D:out", "file:stream", "trail.", "trail ",
            "nUl.txt", "cOn .txt", "LPT¹.dat", "COM9", "a\0b"] {
            assert!(!valid_component(name), "{name:?}");
        }
    }

    #[test]
    fn distinguishes_files_with_and_without_a_leading_bom() {
        let bom_name = "\u{feff}file.bin";
        let bytes = format!(
            "d4:infod5:filesld6:lengthi1e4:pathl8:file.bineed6:lengthi1e4:pathl{}:{bom_name}eee4:name5:group12:piece lengthi16384e6:pieces20:xxxxxxxxxxxxxxxxxxxxee",
            bom_name.len(),
        );
        let preview = super::inspect_bytes(bytes.as_bytes()).unwrap();
        assert_eq!(preview.files[0].path, "file.bin");
        assert_eq!(preview.files[1].path, bom_name);
    }

    #[test]
    fn accepts_normal_unicode_and_numbered_filenames() {
        for name in ["ubuntu.iso", "данные.bin", "LPT10.dat", "NUL-view.txt", ".hidden"] {
            assert!(valid_component(name), "{name:?}");
        }
    }

    #[test]
    fn details_include_per_file_downloaded_bytes() {
        let nonce = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
        let root = std::env::temp_dir().join(format!("frost-file-progress-{}-{nonce}", std::process::id()));
        tauri::async_runtime::block_on(async {
            let library = Library::new(root.join("downloads"), root.join("state")).await.unwrap();
            let metadata = b"d4:infod5:filesld6:lengthi5e4:pathl5:a.bineed6:lengthi7e4:pathl5:b.bineee4:name5:group12:piece lengthi16384e6:pieces20:xxxxxxxxxxxxxxxxxxxxee";
            let transfer = super::add_bytes(&library, metadata.to_vec(), None, Some(vec![0]), None, None).await.unwrap();
            let id = super::parse_id(&transfer.id).unwrap();
            library.session.get(id.into()).unwrap().wait_until_initialized().await.unwrap();
            let details = library.details(&transfer.id).unwrap();
            assert_eq!(details.files.len(), 2);
            assert_eq!(details.files[0].downloaded_bytes, 0);
            assert_eq!(details.files[1].downloaded_bytes, 0);
            assert!(details.files[0].selected);
            assert!(!details.files[1].selected);
            library.stop().await;
        });
        std::fs::remove_dir_all(root).unwrap();
    }

    #[cfg(windows)]
    #[test]
    fn rejects_unc_device_and_traversal_paths() {
        for bad in [
            r"\\attacker\share\evil.torrent",
            r"\\?\UNC\attacker\share\evil.torrent",
            r"\\.\pipe\frost",
            r"\\?\Volume{00000000-0000-0000-0000-000000000000}\a.torrent",
            r"relative\a.torrent",
            r"C:\Downloads\..\evil.torrent",
        ] {
            assert!(!super::is_local_disk_path(std::path::Path::new(bad)), "{bad}");
        }
        for good in [r"C:\Downloads\a.torrent", r"\\?\D:\Downloads\a.torrent"] {
            assert!(super::is_local_disk_path(std::path::Path::new(good)), "{good}");
        }
    }
}
