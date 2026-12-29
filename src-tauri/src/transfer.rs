mod add;
#[cfg(test)]
use add::add_bytes;
use add::commit_add;
mod files;
mod session;
pub(crate) use session::PreparedProfile;
mod magnet;
mod metadata;
mod paths;
#[cfg(test)]
use magnet::magnet_url;
use magnet::{resolve_magnet, MagnetPreviews};
use metadata::{inspect_bytes, read_source, selected_indices};
use paths::{is_regular_directory, open_folder_in_shell, valid_component};
mod stats;
pub use stats::Stats;
mod actions;
mod payload;
pub mod queue;
use librqbit::{dht::Id20, ManagedTorrent, Session};
use serde::Serialize;
use std::{
    collections::{HashMap, HashSet},
    fs::File,
    path::PathBuf,
    sync::Arc,
};
use tauri::{Emitter, State};
use tokio::sync::Mutex;

#[derive(Default, PartialEq)]
enum SessionState {
    #[default]
    Running,
    Stopped,
}

pub struct Library {
    default_output: PathBuf,
    session: Arc<Session>,
    pub network_warning: Option<String>,
    store: std::sync::Mutex<queue::Store>,
    state: PathBuf,
    mutations: Mutex<SessionState>,
    snapshot_requested: tokio::sync::Notify,
    recheck_errors: std::sync::Mutex<HashMap<String, String>>,
    /// Torrents with a recheck in flight. The scan runs without the `mutations` lock, so this
    /// is what keeps a second recheck, a removal and the scheduler away from them.
    rechecking: std::sync::Mutex<HashSet<String>>,
    /// Journalled rechecks from a previous run, waiting for `recover_rechecks`.
    pending_recovery: std::sync::Mutex<Vec<String>>,
    magnet_previews: MagnetPreviews,
    _profile_lock: File,
}

#[derive(Clone, PartialEq, Serialize)]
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

#[tauri::command]
pub(crate) async fn initial_snapshot(library: State<'_, Library>) -> Result<Option<stats::Snapshot>, String> {
    Ok(Some(library.initial_snapshot().await))
}

#[tauri::command]
pub async fn list_torrents(library: State<'_, Library>) -> Result<Vec<Torrent>, String> {
    let mut torrents = {
        let _guard = library.mutations.lock().await;
        library.collect_rows()
    };
    Library::order_rows(&mut torrents);
    Ok(torrents)
}

#[tauri::command]
pub async fn get_session_stats(library: State<'_, Library>) -> Result<Stats, String> {
    let _guard = library.mutations.lock().await;
    Ok(library.stats(library.active_downloads()))
}

#[tauri::command]
pub async fn pause_torrent(library: State<'_, Library>, id: String) -> Result<(), String> {
    library.set_paused(Some(&[id]), true).await
}

#[tauri::command]
pub async fn resume_torrent(library: State<'_, Library>, id: String) -> Result<(), String> {
    library.set_paused(Some(&[id]), false).await
}

#[tauri::command]
pub async fn set_torrents_paused(
    library: State<'_, Library>,
    ids: Vec<String>,
    pause: bool,
) -> Result<(), String> {
    library.set_paused(Some(&ids), pause).await
}

#[tauri::command]
pub fn qa_peer_port(library: State<'_, Library>) -> Result<u16, String> {
    library.session.listen_addr().map(|addr| addr.port()).filter(|_| cfg!(feature = "qa-controls"))
        .ok_or_else(|| "Порт QA недоступен.".into())
}
impl Library {
    pub async fn set_all_paused(&self, pause: bool) -> Result<(), String> {
        self.set_paused(None, pause).await
    }
}
#[tauri::command]
pub async fn remove_torrent(
    library: State<'_, Library>,
    id: String,
    delete_files: bool,
) -> Result<(), String> {
    library.remove(&id, delete_files).await
}

#[tauri::command]
pub async fn recheck_torrent(library: State<'_, Library>, id: String) -> Result<(), String> {
    library.recheck(&id).await
}

#[tauri::command]
pub async fn inspect_torrent(library: State<'_, Library>, source: String) -> Result<Preview, String> {
    let bytes = if source.get(..7).is_some_and(|scheme| scheme.eq_ignore_ascii_case("magnet:")) {
        resolve_magnet(&library, &source).await?.bytes
    } else {
        read_source(source.into()).await?
    };
    inspect_bytes(&bytes)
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

#[tauri::command]
pub async fn get_torrent_details(library: State<'_, Library>, id: String) -> Result<Details, String> {
    library.details(&id).await
}

#[tauri::command]
pub async fn set_file_priority(
    app: tauri::AppHandle,
    library: State<'_, Library>,
    id: String,
    selected_files: Vec<usize>,
) -> Result<(), String> {
    if let Some(error) = library.set_selection(&id, selected_files).await? {
        let _ = app.emit_to("main", "frost://error", error);
    }
    Ok(())
}

#[tauri::command]
pub async fn open_download_folder(
    app: tauri::AppHandle,
    library: State<'_, Library>,
    id: String,
) -> Result<(), String> {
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
    drop(_guard);
    receive.await.map_err(message)?
}

#[tauri::command]
pub async fn add_torrent(
    app: tauri::AppHandle,
    path: PathBuf,
    download_dir: Option<PathBuf>,
    selected_files: Option<Vec<usize>>,
    expected_id: Option<String>,
) -> Result<Torrent, String> {
    let bytes = read_source(path).await?;
    commit_add(app, bytes, download_dir, selected_files, expected_id, None).await
}

#[tauri::command]
pub async fn add_magnet(
    app: tauri::AppHandle,
    library: State<'_, Library>,
    magnet: String,
    download_dir: Option<PathBuf>,
    selected_files: Option<Vec<usize>>,
    expected_id: Option<String>,
) -> Result<Torrent, String> {
    let metadata = resolve_magnet(&library, &magnet).await?;
    commit_add(app, metadata.bytes, download_dir, selected_files, expected_id, metadata.peers).await
}

#[cfg(test)]
mod tests;
