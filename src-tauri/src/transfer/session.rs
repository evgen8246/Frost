use super::{actions, message, queue, Library};
use librqbit::{
    limits::LimitsConfig, DhtSessionConfig, ListenerOptions, MseMode, Session, SessionOptions,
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
        std::fs::create_dir_all(&output).map_err(message)?;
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
        restore.apply(&mut store, &state)?;
        let limits = store.settings.limits()?;
        let mut warnings: Vec<String> = std::mem::take(&mut store.warnings);
        let session = start_session(output, &state, limits, &mut warnings).await?;
        let pending = actions::pending_rechecks(&state)?;
        let library = Self {
            network_warning: (!warnings.is_empty()).then(|| warnings.join("\n")),
            rechecking: std::sync::Mutex::new(pending.iter().cloned().collect()),
            pending_recovery: std::sync::Mutex::new(pending),
            recheck_errors: Default::default(),
            session,
            store: std::sync::Mutex::new(store),
            state,
            mutations: Mutex::default(),
            magnet_preview: Mutex::new(None),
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
