use super::{actions, message, parse_id, queue, Library};
use librqbit::{
    limits::LimitsConfig, DhtSessionConfig, ListenerMode, ListenerOptions, MseMode, Session, SessionOptions,
    SessionPersistenceConfig,
};
use std::{
    fs::File,
    path::{Path, PathBuf},
    sync::Arc,
};
use tokio::{fs, sync::Mutex};

pub(crate) struct PreparedProfile {
    output: PathBuf,
    state: PathBuf,
    profile_lock: File,
    restore: queue::RestorePlan,
}

impl PreparedProfile {
    pub(crate) fn read(output: PathBuf, state: PathBuf) -> Result<Self, String> {
        std::fs::create_dir_all(&state).map_err(message)?;
        let profile_lock = File::options()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(state.join("session.lock"))
            .map_err(message)?;
        profile_lock
            .try_lock()
            .map_err(|error| format!("Не удалось открыть профиль Frost для записи. {error}"))?;
        let restore = queue::RestorePlan::read(&state)?;
        Ok(Self {
            output,
            state,
            profile_lock,
            restore,
        })
    }
}

impl Library {
    #[cfg(test)]
    pub async fn new(output: PathBuf, state: PathBuf) -> Result<Self, String> {
        Self::from_profile(PreparedProfile::read(output, state)?).await
    }

    pub(crate) async fn from_profile(profile: PreparedProfile) -> Result<Self, String> {
        let PreparedProfile {
            output,
            state,
            profile_lock,
            restore,
        } = profile;
        let mut store = queue::Store::open(&state, &output)?;
        let restore_additions = !matches!(&restore, queue::RestorePlan::Invalid(_));
        restore.apply(&mut store, &state)?;
        if restore_additions {
            for entry in std::fs::read_dir(&state).map_err(message)? {
                let path = entry.map_err(message)?.path();
                if path.extension().is_some_and(|extension| extension == "adding")
                    && path.file_stem().and_then(|stem| stem.to_str()).is_some_and(|id| parse_id(id).is_ok())
                {
                    let _ = std::fs::remove_file(path);
                }
            }
        }
        let limits = store.settings.limits()?;
        let mut warnings: Vec<String> = std::mem::take(&mut store.warnings);
        clean_interrupted_writes(&state, &mut warnings)?;
        warnings.extend(actions::cleanup_warnings(&state)?);
        let session = start_session(output.clone(), &state, limits, &mut warnings).await?;
        let pending = actions::pending_rechecks(&state)?;
        if std::env::var("FROST_PEER_DIAGNOSTICS").as_deref() == Ok("1") {
            start_peer_diagnostics(&session, state.clone());
        }
        let library = Self {
            network_warning: (!warnings.is_empty()).then(|| warnings.join("\n")),
            rechecking: std::sync::Mutex::new(pending.iter().cloned().collect()),
            pending_recovery: std::sync::Mutex::new(pending),
            recheck_errors: Default::default(),
            session,
            default_output: output,
            store: std::sync::Mutex::new(store),
            state,
            mutations: Mutex::default(),
            snapshot_requested: Default::default(),
            magnet_preview: Mutex::new(None),
            _profile_lock: profile_lock,
        };
        library.schedule_locked().await?;
        Ok(library)
    }

    pub(super) async fn begin_mutation(&self) -> Result<tokio::sync::MutexGuard<'_, super::SessionState>, String> {
        let guard = self.mutations.lock().await;
        if *guard == super::SessionState::Stopped {
            return Err("Frost завершает работу.".into());
        }
        Ok(guard)
    }

    pub async fn stop(&self) {
        let mut guard = self.mutations.lock().await;
        if *guard == super::SessionState::Stopped {
            return;
        }
        *guard = super::SessionState::Stopped;
        crate::desktop::trace_shutdown("library mutation lock acquired");
        self.session.stop().await;
    }
}

fn clean_interrupted_writes(state: &Path, warnings: &mut Vec<String>) -> Result<(), String> {
    // The profile lock is held, and the engine has not started writing yet.
    for entry in std::fs::read_dir(state).map_err(message)? {
        let entry = entry.map_err(message)?;
        if !entry.file_type().map_err(message)?.is_file() {
            continue;
        }
        let name = entry.file_name();
        let Some(name) = name.to_str() else { continue };
        let Some(stem) = name.strip_suffix(".tmp") else { continue };
        let numbered = |value: &str| value.parse::<u128>().is_ok()
            && value.bytes().all(|byte| byte.is_ascii_digit());
        let known = stem == "session.json"
            || stem.strip_prefix("session-queue-").is_some_and(numbered)
            || [".torrent", ".bitv", ".recheck"].iter().any(|suffix| {
                stem.strip_suffix(suffix).is_some_and(|hash| parse_id(hash).is_ok())
            })
            || stem.strip_suffix(".cleanup").and_then(|key| key.split_once('-'))
                .is_some_and(|(hash, stamp)| parse_id(hash).is_ok() && numbered(stamp));
        if known {
            if let Err(error) = std::fs::remove_file(entry.path()) {
                if error.kind() != std::io::ErrorKind::NotFound {
                    warnings.push(format!("Не удалось удалить временный файл {name}. {error}"));
                }
            }
        }
    }
    Ok(())
}

async fn start_session(
    output: PathBuf,
    state: &Path,
    limits: LimitsConfig,
    warnings: &mut Vec<String>,
) -> Result<Arc<Session>, String> {
    let qa = cfg!(feature = "qa-controls") && std::env::var_os("FROST_PROFILE_DIR").is_some();
    let qa_dht_bootstrap = qa
        .then(|| std::fs::read_to_string(state.join("qa-dht-port")).ok())
        .flatten()
        .and_then(|port| port.trim().parse::<u16>().ok())
        .map(|port| vec![format!("127.0.0.1:{port}")]);
    let ipv4_only = qa_dht_bootstrap.is_some();
    let bootstrap = qa_dht_bootstrap.unwrap_or_else(|| {
        librqbit::dht::DHT_BOOTSTRAP.iter().copied()
            .chain(["router.bittorrent.com:6881", "router.utorrent.com:6881"])
            .map(str::to_owned)
            .collect()
    });
    let upnp = !qa && std::env::var("FROST_UPNP").as_deref() == Ok("1");
    let mut dual_stack = !ipv4_only;
    let mut ports = if cfg!(test) {
        0..0
    } else if qa {
        41000..41100
    } else {
        49160..49260
    };
    let mut port = ports.next();
    let mut enable_dht = !cfg!(test);
    let mut persist_dht = true;
    let mut recovered_session = false;

    loop {
        let options = SessionOptions {
            ipv4_only: !dual_stack,
            dht: enable_dht.then(|| DhtSessionConfig {
                bootstrap_addrs: Some(bootstrap.clone()),
                persistence: persist_dht.then(|| librqbit::dht::DhtPersistenceConfig {
                    config_filename: Some(state.join("dht.json")),
                    ..Default::default()
                }),
                ..Default::default()
            }),
            listen: port.map(|port| ListenerOptions {
                mode: ListenerMode::TcpAndUtp,
                enable_upnp_port_forwarding: upnp,
                ipv4_only: !dual_stack,
                listen_addr: if dual_stack {
                    (std::net::Ipv6Addr::UNSPECIFIED, port).into()
                } else {
                    (std::net::Ipv4Addr::UNSPECIFIED, port).into()
                },
                ..Default::default()
            }),
            disable_local_service_discovery: true,
            mse_mode: MseMode::Enabled,
            ratelimits: limits,
            fastresume: true,
            persistence: Some(SessionPersistenceConfig::Json {
                folder: Some(state.to_owned()),
            }),
            ..Default::default()
        };
        match Session::new_with_opts(output.clone(), options).await {
            Ok(session) => return Ok(session),
            Err(e)
                if port.is_some()
                    && e.chain()
                        .any(|cause| cause.to_string() == "error starting TCP listener") =>
            {
                if dual_stack {
                    dual_stack = false;
                    continue;
                }
                dual_stack = !ipv4_only;
                port = ports.next();
                if port.is_some() {
                    continue;
                }
                warnings.push("Не удалось открыть входящий TCP-порт. Frost продолжит исходящие подключения к пирам.".into());
            }
            Err(e)
                if enable_dht
                    && persist_dht
                    && e.to_string() == "error initializing persistent DHT" =>
            {
                persist_dht = false;
                warnings.push("Не удалось использовать сохранённую таблицу DHT. Frost попробует подключиться заново.".into());
            }
            Err(e) if enable_dht && !persist_dht && e.to_string() == "error initializing DHT" => {
                enable_dht = false;
                warnings.push("DHT недоступна. Для поиска пиров используйте торрент или magnet со своим трекером.".into());
            }
            Err(error)
                if !recovered_session
                    && error.chain().any(|cause| {
                        cause.to_string() == "error deserializing session database"
                    }) =>
            {
                let backup = backup_invalid_session(state).await?;
                recovered_session = true;
                warnings.push(format!(
                        "Сохранённая сессия повреждена. Frost запустился с пустым списком загрузок. Файлы загрузок сохранены. Копия сессии: {}",
                        backup.display()
                    ));
            }
            Err(error) => return Err(format!("Не удалось открыть сессию. {error:#}")),
        }
    }
}

async fn backup_invalid_session(state: &Path) -> Result<PathBuf, String> {
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(message)?
        .as_nanos();
    let backup = state.join(format!("session.invalid-{stamp}.json"));
    fs::rename(state.join("session.json"), &backup)
        .await
        .map_err(|error| format!("Не удалось сохранить повреждённую сессию Frost. {error}"))?;
    Ok(backup)
}

// Keep only the latest snapshot. Never persist addresses, client names or tracker URLs.
fn start_peer_diagnostics(session: &Arc<Session>, state: PathBuf) {
    let stop = session.cancellation_token().clone();
    let session = Arc::downgrade(session);
    tokio::spawn(async move {
        let path = state.join("peer-diagnostics.json");
        let temp = state.join("peer-diagnostics.tmp");
        loop {
            tokio::select! {
                _ = stop.cancelled() => return,
                _ = tokio::time::sleep(std::time::Duration::from_secs(5)) => {}
            }
            let Some(session) = session.upgrade() else { return };
            let torrents = session.with_torrents(|entries| {
                entries.filter_map(|(id, handle)| Some((id, handle.live()?))).collect::<Vec<_>>()
            });
            let mut rows = Vec::new();
            for (id, live) in torrents {
                let snapshot = live.per_peer_stats_snapshot(librqbit::PeerStatsFilter {
                    state: librqbit::PeerStatsFilterState::All,
                });
                for (address, peer) in snapshot.peers {
                    rows.push(serde_json::json!({
                        "torrent": id,
                        "ipv6": address.starts_with('['),
                        "state": peer.state,
                        "transport": peer.conn_kind,
                        "lastFailure": peer.last_failure,
                        "counters": peer.counters,
                    }));
                }
            }
            let Ok(bytes) = serde_json::to_vec(&rows) else { continue };
            if fs::write(&temp, bytes).await.is_ok() {
                let _ = fs::rename(&temp, &path).await;
            }
        }
    });
}
