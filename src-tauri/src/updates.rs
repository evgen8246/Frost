use crate::transfer::Library;
use reqwest::Client;
use semver::Version;
use serde::Deserialize;
use std::time::Duration;
use tauri::{ipc::Channel, AppHandle, Manager, State};
use tauri_plugin_updater::{Update, UpdaterExt};
use tokio::sync::Mutex;

#[cfg(test)]
mod tests;

pub(crate) const PUBLIC_KEY: &str = match option_env!("FROST_UPDATER_PUBLIC_KEY") {
    Some(key) => key,
    None => "",
};
const LATEST: &str = "https://api.github.com/repos/evgen8246/Frost/releases/latest";
const DOWNLOAD: &str = "https://github.com/evgen8246/Frost/releases/download";
const CHECK_ERROR: &str = "Не удалось проверить обновления. Попробуйте позже.";
const DOWNLOAD_ERROR: &str = "Не удалось скачать обновление. Повторите попытку.";
const SIGNATURE_ERROR: &str = "Не удалось подтвердить подпись и версию обновления.";
const BUSY: &str = "Обновление уже выполняется.";

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    draft: bool,
    prerelease: bool,
    assets: Vec<Asset>,
}

#[derive(Deserialize)]
struct Asset {
    name: String,
    size: usize,
}

struct Package {
    version: Version,
    url: String,
    size: usize,
}

impl Release {
    fn package(&self, current: &Version) -> Result<Option<Package>, &'static str> {
        let version = self
            .tag_name
            .strip_prefix('v')
            .and_then(|v| Version::parse(v).ok())
            .ok_or(CHECK_ERROR)?;
        if self.draft || self.prerelease || !version.pre.is_empty() || !version.build.is_empty() {
            return Err(CHECK_ERROR);
        }
        if &version <= current {
            return Ok(None);
        }
        // Never accept a download URL or an installer name from the WebView or release metadata.
        let name = format!("Frost_{version}_x64-setup.exe");
        let size = self
            .assets
            .iter()
            .find(|a| a.name == name)
            .map(|a| a.size)
            .filter(|size| (1..=64 * 1024 * 1024).contains(size))
            .ok_or(DOWNLOAD_ERROR)?;
        let signature = format!("{name}.sig");
        if !self
            .assets
            .iter()
            .any(|a| a.name == signature && (1..=4096).contains(&a.size))
        {
            return Err(SIGNATURE_ERROR);
        }
        Ok(Some(Package {
            url: format!("{DOWNLOAD}/v{version}/{name}"),
            version,
            size,
        }))
    }
}

struct Pending {
    package: Package,
    signature: String,
    bytes: Vec<u8>,
    restart: bool,
}

impl Pending {
    // Adapt GitHub's two release assets to Tauri's version-bound signed update format.
    fn update<R: tauri::Runtime>(&self, app: &AppHandle<R>) -> Result<Update, &'static str> {
        // A restart must not reopen a magnet link or .torrent from the original launch.
        let mut builder = app.updater_builder().restart_after_install(false);
        if self.restart {
            builder = builder.installer_args(["/R", "/ARGS"]);
        }
        builder
            .endpoints(vec![LATEST.parse().map_err(|_| CHECK_ERROR)?])
            .and_then(|builder| builder.build())
            .and_then(|updater| {
                updater.restore_update(serde_json::json!({
                    "version": self.package.version.to_string(),
                    "url": self.package.url,
                    "signature": self.signature,
                }))
            })
            .map_err(|_| SIGNATURE_ERROR)?
            .ok_or(CHECK_ERROR)
    }
}

#[derive(Default)]
pub(crate) struct Updates(Mutex<Option<Pending>>);

async fn fetch(
    client: &Client,
    url: &str,
    limit: usize,
    progress: Option<&Channel<u32>>,
) -> Result<Vec<u8>, &'static str> {
    let error = if progress.is_some() {
        DOWNLOAD_ERROR
    } else {
        CHECK_ERROR
    };
    let timeout = if progress.is_some() { 180 } else { 15 };
    let mut response = client
        .get(url)
        .timeout(Duration::from_secs(timeout))
        .send()
        .await
        .map_err(|_| error)?;
    // Redirects are followed by reqwest. Only accept a complete final response.
    if response.status() != reqwest::StatusCode::OK {
        return Err(error);
    }
    if response
        .content_length()
        .is_some_and(|length| length > limit as u64)
    {
        return Err(error);
    }
    let mut bytes = Vec::new();
    let mut last = 0;
    while let Some(chunk) = response.chunk().await.map_err(|_| error)? {
        if chunk.len() > limit - bytes.len() {
            return Err(error);
        }
        bytes.extend_from_slice(&chunk);
        if let Some(progress) = progress {
            // Reserve 100% for the verified package. A fast connection can deliver many small chunks.
            let percent = (bytes.len() as u64 * 100 / limit as u64).min(99) as u32;
            if percent > last {
                let _ = progress.send(percent);
                last = percent;
            }
        }
    }
    if progress.is_some() && bytes.len() != limit {
        return Err(error);
    }
    Ok(bytes)
}

async fn latest_package(
    client: &Client,
    url: &str,
    current: &Version,
) -> Result<Option<Package>, &'static str> {
    let metadata = fetch(client, url, 512 * 1024, None).await?;
    let release: Release = serde_json::from_slice(&metadata).map_err(|_| CHECK_ERROR)?;
    release.package(current)
}

#[tauri::command]
pub async fn check_for_updates(
    app: AppHandle,
    updates: State<'_, Updates>,
    progress: Channel<u32>,
) -> Result<Option<String>, String> {
    let mut slot = updates.0.try_lock().map_err(|_| BUSY)?;
    if let Some(pending) = slot.as_ref() {
        return Ok(Some(pending.package.version.to_string()));
    }
    let client = Client::builder()
        .user_agent(concat!("Frost/", env!("CARGO_PKG_VERSION")))
        .https_only(true)
        .connect_timeout(Duration::from_secs(8))
        .build()
        .map_err(|_| CHECK_ERROR)?;
    let Some(package) = latest_package(&client, LATEST, &app.package_info().version).await? else {
        return Ok(None);
    };
    if PUBLIC_KEY.trim().is_empty()
        || !cfg!(all(windows, target_arch = "x86_64"))
        || cfg!(feature = "qa-controls")
        || std::env::var_os("FROST_PROFILE_DIR").is_some()
    {
        return Err("В этой сборке установка обновлений недоступна.".into());
    }
    let _ = progress.send(0);
    let signature = fetch(&client, &format!("{}.sig", package.url), 4096, None)
        .await
        .map_err(|_| DOWNLOAD_ERROR)?;
    let signature = std::str::from_utf8(&signature)
        .map_err(|_| SIGNATURE_ERROR)?
        .trim();
    let bytes = fetch(&client, &package.url, package.size, Some(&progress)).await?;
    let pending = Pending {
        package,
        signature: signature.to_owned(),
        bytes,
        restart: false,
    };
    let update = pending.update(&app)?;
    update.verify(&pending.bytes).map_err(|_| SIGNATURE_ERROR)?;
    *slot = Some(pending);
    let _ = progress.send(100);
    Ok(Some(update.version))
}

#[tauri::command]
pub fn install_update(app: AppHandle, updates: State<'_, Updates>) -> Result<(), String> {
    let mut slot = updates.0.try_lock().map_err(|_| BUSY)?;
    let pending = slot.as_mut().ok_or("Сначала проверьте обновления.")?;
    pending.restart = true;
    drop(slot);
    app.exit(0);
    Ok(())
}

// Tauri exits the process on successful installation. Only call it after Library::stop.
// Never wait for an unfinished HTTP request when closing Frost.
pub(crate) fn install_on_exit(app: &AppHandle) -> Result<(), &'static str> {
    let Some(pending) = app
        .state::<Updates>()
        .0
        .try_lock()
        .ok()
        .and_then(|mut slot| slot.take())
    else {
        return Ok(());
    };
    if pending.restart || app.state::<Library>().settings().auto_update {
        pending
            .update(app)?
            .install(pending.bytes)
            .map_err(|_| "install")?;
    }
    Ok(())
}
