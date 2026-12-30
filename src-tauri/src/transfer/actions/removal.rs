use super::{commit_journal, inspect_bytes, message, output, parse_id, require_ready, Library, Payload};
use std::path::{Path, PathBuf};

impl Library {
    pub(in crate::transfer) async fn remove(&self, id: &str, delete_files: bool) -> Result<(), String> {
        let hash = parse_id(id)?;
        let _guard = self.begin_mutation().await?;
        // A recheck does not hold the lock while it scans, so keep the torrent from being
        // removed underneath it.
        if self.rechecking.lock().unwrap().contains(&hash.as_string()) {
            return Err("Дождитесь завершения проверки файлов.".into());
        }
        let journal = self.state.join(format!("{}.recheck", hash.as_string()));
        let has_journal = journal.try_exists().map_err(message)?;
        if has_journal {
            if delete_files {
                return Err("Сначала повторите незавершённую проверку.".into());
            }
            // Cancel the journal before committing removal so startup cannot replay it.
            std::fs::remove_file(&journal).map_err(message)?;
        }
        let handle = self.session.get(hash.into());
        let cleanup = if let Some(handle) = handle.as_ref().filter(|_| delete_files) {
            require_ready(handle)?;
            let bytes = handle
                .with_metadata(|m| m.torrent_bytes.clone())
                .map_err(message)?;
            let preview = inspect_bytes(&bytes)?;
            let folder = output(self, handle)?;
            let payload = Payload::open(&folder, &preview.id, &preview.files, true)?;
            let stamp = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map_err(message)?
                .as_nanos();
            let pending = self.state.join(format!("{}-{stamp}.cleanup", preview.id));
            let temp = pending.with_extension("cleanup.tmp");
            let file = std::fs::File::create_new(&temp).map_err(message)?;
            commit_journal(file, &temp, &pending, |file| {
                serde_json::to_writer(file, &folder).map_err(message)
            })?;
            Some((payload, pending, folder))
        } else {
            None
        };
        if handle.is_some() {
            if let Err(error) = self.session.delete(hash.into(), false).await {
                if let Some((_, pending, _)) = &cleanup {
                    let _ = std::fs::remove_file(pending);
                }
                return Err(format!("Не удалось сохранить удаление торрента. {error:#}"));
            }
        }
        #[cfg(test)]
        if cleanup.is_some()
            && std::env::var_os("FROST_TEST_CRASH_CLEANUP").as_deref() == Some(self.state.as_os_str())
        {
            std::process::exit(65);
        }
        let removed_from_queue = self.store.lock().unwrap().remove(&hash.as_string());
        self.recheck_errors.lock().unwrap().remove(&hash.as_string());
        let scheduled = self.schedule_locked().await;
        drop(_guard);
        self.snapshot_requested.notify_one();
        // The session on disk must already exclude this torrent before any files are unlinked.
        if let Some((payload, pending, folder)) = cleanup {
            tauri::async_runtime::spawn_blocking(move || {
                payload.delete_files().map_err(|error| {
                    format!("Торрент удалён из библиотеки, но часть файлов могла остаться в {}. {error}", folder.display())
                })?;
                std::fs::remove_file(pending).map_err(message)
            }).await.map_err(message)??;
        }
        removed_from_queue.map_err(|error| {
            format!("Торрент удалён из библиотеки, но не удалось обновить очередь. {error}")
        })?;
        scheduled
    }
}

/// Report interrupted cleanup without deleting paths whose original handles were lost.
pub(in crate::transfer) fn cleanup_warnings(state: &Path) -> Result<Vec<String>, String> {
    let mut warnings = Vec::new();
    for entry in std::fs::read_dir(state).map_err(message)? {
        let path = entry.map_err(message)?.path();
        if path.extension().is_some_and(|ext| ext == "cleanup") {
            let folder = std::fs::read(&path).ok()
                .and_then(|data| serde_json::from_slice::<PathBuf>(&data).ok());
            let location = folder.as_deref().unwrap_or(&path);
            warnings.push(format!(
                "Удаление файлов могло прерваться. Проверьте {}. Запись операции: {}.",
                location.display(), path.display()
            ));
        }
    }
    Ok(warnings)
}
