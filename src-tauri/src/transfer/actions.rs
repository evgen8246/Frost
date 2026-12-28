use super::{
    inspect_bytes, message, parse_id, payload::Payload, selected_indices, Library, ManagedTorrent, TorrentFile,
};
use librqbit::{dht::Id20, AddTorrent, AddTorrentOptions, AddTorrentResponse, Api, TorrentStatsState};
use serde::{Deserialize, Serialize};
use std::{
    io::{self, Write},
    path::{Path, PathBuf},
};

#[derive(Serialize, Deserialize)]
struct Recheck {
    output: PathBuf,
    selected: Option<Vec<usize>>,
    paused: bool,
    order: usize,
}

impl Recheck {
    fn mark_selected(&self, files: &mut [TorrentFile]) -> Result<(), String> {
        let selected = selected_indices(files, self.selected.clone())?;
        for file in files {
            file.selected = selected.binary_search(&file.index).is_ok();
        }
        Ok(())
    }
}

fn commit_journal(
    file: std::fs::File,
    temporary: &Path,
    journal: &Path,
    write: impl FnOnce(&mut std::fs::File) -> Result<(), String>,
) -> Result<(), String> {
    let mut file = file;
    let written = write(&mut file).and_then(|()| file.sync_all().map_err(message));
    drop(file);
    let result = written.and_then(|()| std::fs::rename(temporary, journal).map_err(message));
    if result.is_err() {
        let _ = std::fs::remove_file(temporary);
    }
    result
}

fn output(library: &Library, handle: &ManagedTorrent) -> Result<PathBuf, String> {
    let details = Api::new(library.session.clone(), None)
        .api_torrent_details(handle.info_hash().into())
        .map_err(message)?;
    Ok(details.output_folder.into())
}

fn require_ready(handle: &ManagedTorrent) -> Result<(), String> {
    if matches!(handle.summary_stats().state, TorrentStatsState::Initializing { .. }) {
        return Err("Дождитесь завершения проверки файлов.".into());
    }
    Ok(())
}

impl Library {
    pub(super) async fn remove(&self, id: &str, delete_files: bool) -> Result<(), String> {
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

    /// Rescans a torrent's files. The scan can take minutes on a large torrent, so the
    /// `mutations` lock is held only to switch the engine state before and after it.
    /// `rechecking` keeps a second recheck or a removal of the same torrent out meanwhile.
    pub(super) async fn recheck(&self, id: &str) -> Result<(), String> {
        let hash = parse_id(id)?;
        let id = hash.as_string();
        if !self.rechecking.lock().unwrap().insert(id.clone()) {
            return Err("Проверка файлов уже выполняется.".into());
        }
        let result = self.recheck_inner(&hash).await;
        let guard = self.begin_mutation().await;
        self.rechecking.lock().unwrap().remove(&id);
        let _guard = guard?;
        let outcome = match result {
            Ok(()) => self.schedule_locked().await,
            Err(error) => Err(error),
        };
        drop(_guard);
        self.snapshot_requested.notify_one();
        outcome
    }

    async fn recheck_inner(&self, hash: &Id20) -> Result<(), String> {
        let id = hash.as_string();
        let journal = self.state.join(format!("{id}.recheck"));
        if journal.try_exists().map_err(message)? {
            let result = self.replay_recheck(&journal).await;
            return self.record_recheck(&id, result);
        }
        let (operation, bytes, payload) = {
            let _guard = self.begin_mutation().await?;
            let handle = self.session.get((*hash).into()).ok_or("Торрент не найден.")?;
            require_ready(&handle)?;
            let bytes = handle
                .with_metadata(|m| m.torrent_bytes.clone())
                .map_err(message)?;
            let operation = Recheck {
                output: output(self, &handle)?,
                selected: handle.only_files(),
                paused: self.store.lock().unwrap().entries.iter().find(|e| e.id == id).is_some_and(|e| e.paused),
                order: handle.id(),
            };
            let mut preview = inspect_bytes(&bytes)?;
            operation.mark_selected(&mut preview.files)?;
            let payload = Payload::open(&operation.output, &preview.id, &preview.files, false)?;
            // Persist metainfo and intent before the engine forgets the original row.
            let temp = journal.with_extension("recheck.tmp");
            let file = std::fs::File::create(&temp).map_err(message)?;
            commit_journal(file, &temp, &journal, |file| {
                serde_json::to_writer(&mut *file, &operation).map_err(message)?;
                file.write_all(b"\n")
                    .and_then(|_| file.write_all(&bytes))
                    .map_err(message)
            })?;
            (operation, bytes, payload)
        };
        let result = self
            .apply_recheck(&journal, operation, &bytes, payload)
            .await;
        self.record_recheck(&id, result)
    }

    async fn replay_recheck(&self, journal: &Path) -> Result<(), String> {
        let data = std::fs::read(journal).map_err(message)?;
        let split = data
            .iter()
            .position(|c| *c == b'\n')
            .ok_or("Повреждена запись проверки.")?;
        let operation: Recheck = serde_json::from_slice(&data[..split]).map_err(message)?;
        let bytes = &data[split + 1..];
        let mut preview = inspect_bytes(bytes)?;
        if journal.file_stem().and_then(|n| n.to_str()) != Some(&preview.id) {
            return Err("Несовпадение идентификатора записи проверки.".into());
        }
        operation.mark_selected(&mut preview.files)?;
        let payload = Payload::open(&operation.output, &preview.id, &preview.files, false)?;
        self.apply_recheck(journal, operation, bytes, payload).await
    }

    /// Replaces the engine handle with a freshly scanned one. Takes the `mutations` lock
    /// itself, in two short steps around the scan; callers must not hold it.
    async fn apply_recheck(
        &self,
        journal: &Path,
        operation: Recheck,
        bytes: &[u8],
        payload: Payload,
    ) -> Result<(), String> {
        let id = journal
            .file_stem()
            .and_then(|n| n.to_str())
            .ok_or("Некорректный идентификатор.")?;
        let hash = parse_id(id)?;
        let paused = operation.paused;
        let output_folder = operation.output.to_str().ok_or("Некорректный путь.")?.to_owned();
        // After a crash the restored handle may still be scanning. Let it finish before the
        // handle is replaced, without blocking the rest of the app meanwhile.
        if let Some(handle) = self.session.get(hash.into()) {
            if matches!(handle.summary_stats().state, TorrentStatsState::Initializing { .. }) {
                let _ = handle.wait_until_initialized().await;
            }
        }
        let handle = {
            let _guard = self.begin_mutation().await?;
            if self.session.get(hash.into()).is_some() {
                self.session
                    .delete(hash.into(), false)
                    .await
                    .map_err(message)?;
            }
            // The JSON store logs cleanup failures. Explicitly exclude stale fast-resume bits.
            match std::fs::remove_file(self.state.join(format!("{id}.bitv"))) {
                Err(e) if e.kind() != io::ErrorKind::NotFound => return Err(message(e)),
                _ => {}
            }
            let preferred_id = self
                .session
                .get(operation.order.into())
                .is_none()
                .then_some(operation.order);
            let response = self
                .session
                .add_torrent(
                    AddTorrent::from_bytes(bytes.to_vec()),
                    Some(AddTorrentOptions {
                        output_folder: Some(output_folder),
                        only_files: operation.selected,
                        overwrite: true,
                        paused: true,
                        preferred_id,
                        ..Default::default()
                    }),
                )
                .await
                .map_err(|e| format!("Не удалось запустить проверку. {e:#}"))?;
            let AddTorrentResponse::Added(_, handle) = response else {
                return Err("Не удалось восстановить запись для проверки.".into());
            };
            handle
        };
        // The scan runs without the lock. Keep the journal and the pinned payload until it
        // finishes: a crash mid-scan must restart it.
        handle.wait_until_initialized().await.map_err(message)?;
        let _guard = self.begin_mutation().await?;
        drop(payload);
        self.store.lock().unwrap().insert(id, paused)?;
        std::fs::remove_file(journal).map_err(message)
    }

    fn record_recheck(&self, id: &str, result: Result<(), String>) -> Result<(), String> {
        let mut errors = self.recheck_errors.lock().unwrap();
        if let Err(error) = &result {
            errors.insert(id.to_owned(), error.clone());
        } else {
            errors.remove(id);
        }
        result
    }

    /// Finishes rechecks that a previous run left in a journal. `Library::new` only notes
    /// them, so the window can open at once; the app spawns this once the library is
    /// managed. Until a torrent is done here the scheduler leaves it alone.
    pub async fn recover_rechecks(&self) {
        let ids = std::mem::take(&mut *self.pending_recovery.lock().unwrap());
        for id in ids {
            let journal = self.state.join(format!("{id}.recheck"));
            let result = self.replay_recheck(&journal).await;
            let Ok(_guard) = self.begin_mutation().await else { return };
            self.rechecking.lock().unwrap().remove(&id);
            let _ = self.record_recheck(&id, result);
            // The periodic queue tick retries and reports scheduling failures separately.
            let _ = self.schedule_locked().await;
            drop(_guard);
            self.snapshot_requested.notify_one();
        }
    }
}

/// Report interrupted cleanup without deleting paths whose original handles were lost.
pub(super) fn cleanup_warnings(state: &Path) -> Result<Vec<String>, String> {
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

/// Ids of the torrents that have an unfinished recheck journal in `state`.
pub(super) fn pending_rechecks(state: &Path) -> Result<Vec<String>, String> {
    let mut ids = Vec::new();
    for entry in std::fs::read_dir(state).map_err(message)? {
        let path = entry.map_err(message)?.path();
        if path.extension().is_some_and(|ext| ext == "recheck") {
            if let Some(id) = path.file_stem().and_then(|s| s.to_str()) {
                if parse_id(id).is_ok() {
                    ids.push(id.to_owned());
                }
            }
        }
    }
    Ok(ids)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::transfer::add_bytes;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn recheck_reads_disk_and_preserves_a_paused_selection() {
        let root = std::env::temp_dir().join(format!(
            "frost-recheck-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        tauri::async_runtime::block_on(async {
            let library = Library::new(root.join("downloads"), root.join("state"))
                .await
                .unwrap();
            let mut bytes =
                b"d4:infod6:lengthi3e4:name3:abc12:piece lengthi16384e6:pieces20:".to_vec();
            bytes.extend([
                0xa9, 0x99, 0x3e, 0x36, 0x47, 0x06, 0x81, 0x6a, 0xba, 0x3e, 0x25, 0x71, 0x78, 0x50,
                0xc2, 0x6c, 0x9c, 0xd0, 0xd8, 0x9d,
            ]);
            bytes.extend(b"ee");
            let added = add_bytes(&library, bytes, None, Some(vec![0]), None, None)
                .await
                .unwrap();
            let hash = parse_id(&added.id).unwrap();
            let handle = library.session.get(hash.into()).unwrap();
            handle.wait_until_initialized().await.unwrap();
            library.set_paused(Some(std::slice::from_ref(&added.id)), true).await.unwrap();
            let folder = output(&library, &handle).unwrap();
            std::fs::write(folder.join("abc"), b"abc").unwrap();
            library.recheck(&added.id).await.unwrap();
            let handle = library.session.get(hash.into()).unwrap();
            assert_eq!(handle.stats().progress_bytes, 3);
            assert!(matches!(handle.stats().state, TorrentStatsState::Paused));
            assert_eq!(handle.only_files(), Some(vec![0]));
            std::fs::write(folder.join("abc"), b"bad").unwrap();
            library.recheck(&added.id).await.unwrap();
            assert_eq!(
                library
                    .session
                    .get(hash.into())
                    .unwrap()
                    .stats()
                    .progress_bytes,
                0
            );
            // Simulate process loss between engine detach and re-add.
            let operation = Recheck {
                output: folder.clone(),
                selected: Some(vec![0]),
                paused: true,
                order: handle.id(),
            };
            let metadata = handle.with_metadata(|m| m.torrent_bytes.clone()).unwrap();
            let journal = library.state.join(format!("{}.recheck", added.id));
            let mut data = serde_json::to_vec(&operation).unwrap();
            data.push(b'\n');
            data.extend_from_slice(&metadata);
            std::fs::write(&journal, data).unwrap();
            library.session.delete(hash.into(), false).await.unwrap();
            library.stop().await;
            drop(library);
            let library = Library::new(root.join("downloads"), root.join("state"))
                .await
                .unwrap();
            // Opening the library only notes the journal; the scan runs in the background.
            assert!(journal.exists());
            assert!(library.rechecking.lock().unwrap().contains(&added.id));
            assert!(library.remove(&added.id, false).await.is_err());
            library.recover_rechecks().await;
            assert!(library.rechecking.lock().unwrap().is_empty());
            let restored = library.session.get(hash.into()).unwrap();
            assert!(matches!(restored.stats().state, TorrentStatsState::Paused));
            assert_eq!(restored.only_files(), Some(vec![0]));
            assert!(!journal.exists());
            library.remove(&added.id, true).await.unwrap();
            assert!(!folder.join("abc").exists());
            assert!(library.session.get(hash.into()).is_none());
            library.stop().await;
        });
        std::fs::remove_dir_all(root).unwrap();
    }
    #[test]
    fn a_long_recheck_does_not_hold_the_queue_lock() {
        use std::sync::Arc;
        use std::time::Duration;

        const LENGTH: usize = 512 * 1024 * 1024;
        let root = std::env::temp_dir().join(format!(
            "frost-recheck-lock-{}",
            SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()
        ));
        tauri::async_runtime::block_on(async {
            let library = Arc::new(
                Library::new(root.join("downloads"), root.join("state"))
                    .await
                    .unwrap(),
            );
            let pieces = LENGTH / (1024 * 1024);
            let mut bytes = format!(
                "d4:infod6:lengthi{LENGTH}e4:name3:big12:piece lengthi1048576e6:pieces{}:",
                pieces * 20
            )
            .into_bytes();
            bytes.extend(vec![7u8; pieces * 20]);
            bytes.extend(b"ee");
            let added = add_bytes(&library, bytes, None, None, None, None).await.unwrap();
            let hash = parse_id(&added.id).unwrap();
            let handle = library.session.get(hash.into()).unwrap();
            handle.wait_until_initialized().await.unwrap();
            let folder = output(&library, &handle).unwrap();
            std::fs::File::create(folder.join("big")).unwrap().set_len(LENGTH as u64).unwrap();

            {
                let (library, id) = (library.clone(), added.id.clone());
                // Detached on purpose: after stop() the engine never reports the scan as done.
                let _ = tauri::async_runtime::spawn(async move { library.recheck(&id).await });
            }
            let mut scanning = false;
            for _ in 0..30_000 {
                let state = library.session.get(hash.into()).map(|h| h.stats().state);
                if matches!(state, Some(TorrentStatsState::Initializing { .. })) {
                    scanning = true;
                    break;
                }
                tokio::time::sleep(Duration::from_millis(1)).await;
            }
            assert!(scanning, "the recheck never reached the scanning state");
            // While the scan runs the lock is free. It is held for a moment right after the
            // handle is replaced, so allow a short retry.
            let mut free = false;
            for _ in 0..2_000 {
                if library.mutations.try_lock().is_ok() {
                    free = true;
                    break;
                }
                tokio::time::sleep(Duration::from_millis(1)).await;
            }
            assert!(free, "recheck must not hold the lock while scanning");
            // Controls keep working and the torrent is protected from a second operation.
            library.set_all_paused(true).await.unwrap();
            assert!(library.recheck(&added.id).await.is_err());
            assert!(library.remove(&added.id, false).await.is_err());
            assert!(library.remove(&added.id, true).await.is_err());
            // Quitting must not wait for the scan to finish. (The interrupted recheck keeps its
            // journal, so the next start resumes it.)
            tokio::time::timeout(Duration::from_secs(10), library.stop())
                .await
                .expect("stop() must not wait for a running recheck");
        });
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn remove_can_be_retried_after_a_session_write_failure_and_survives_restart() {
        let nonce = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let root = std::env::temp_dir().join(format!("frost-remove-retry-{nonce}"));
        let output = root.join("downloads");
        let state = root.join("state");
        tauri::async_runtime::block_on(async {
            let library = Library::new(output.clone(), state.clone()).await.unwrap();
            let bytes = b"d4:infod6:lengthi3e4:name3:abc12:piece lengthi16384e6:pieces20:xxxxxxxxxxxxxxxxxxxxee";
            let added = add_bytes(&library, bytes.to_vec(), None, None, None, None).await.unwrap();
            let hash = parse_id(&added.id).unwrap();
            library.session.get(hash.into()).unwrap().wait_until_initialized().await.unwrap();
            library.set_paused(Some(std::slice::from_ref(&added.id)), true).await.unwrap();
            let file = library.details(&added.id).await.unwrap().download_dir.join("abc");
            std::fs::write(&file, b"abc").unwrap();

            // A directory at the temporary filename forces the JSON save to fail.
            let blocked = state.join("session.json.tmp");
            std::fs::create_dir(&blocked).unwrap();
            let error = library.remove(&added.id, true).await.unwrap_err();
            assert!(error.contains("Не удалось сохранить удаление торрента."));
            assert!(library.session.get(hash.into()).is_some());
            assert_eq!(std::fs::read(&file).unwrap(), b"abc");
            assert!(cleanup_warnings(&state).unwrap().is_empty());
            assert!(std::fs::read_to_string(state.join("session.json")).unwrap().contains(&added.id));
            std::fs::remove_dir(&blocked).unwrap();

            library.remove(&added.id, true).await.unwrap();
            assert!(!file.exists());
            assert!(library.rows().is_empty());
            assert!(cleanup_warnings(&state).unwrap().is_empty());
            library.stop().await;
            drop(library);

            let restored = Library::new(output, state).await.unwrap();
            assert!(restored.rows().is_empty());
            restored.stop().await;
        });
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn restart_reports_interrupted_cleanup_and_preserves_remaining_files() {
        let bytes = b"d4:infod6:lengthi3e4:name3:abc12:piece lengthi16384e6:pieces20:xxxxxxxxxxxxxxxxxxxxee";
        if let Some(state) = std::env::var_os("FROST_TEST_CRASH_CLEANUP").map(PathBuf::from) {
            let output = state.parent().unwrap().join("downloads");
            tauri::async_runtime::block_on(async {
                let library = Library::new(output, state).await.unwrap();
                let torrent = add_bytes(&library, bytes.to_vec(), None, None, None, None).await.unwrap();
                let handle = library.torrent_handle(&torrent.id).unwrap();
                handle.wait_until_initialized().await.unwrap();
                library.set_paused(Some(std::slice::from_ref(&torrent.id)), true).await.unwrap();
                std::fs::write(handle.output_folder().join("abc"), b"abc").unwrap();
                library.remove(&torrent.id, true).await.unwrap();
            });
            panic!("the child must exit after detaching the torrent");
        }

        let nonce = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let root = std::env::temp_dir().join(format!("frost-cleanup-restart-{nonce}"));
        let state = root.join("state");
        let output = root.join("downloads");
        let child = std::process::Command::new(std::env::current_exe().unwrap())
            .args(["--exact", "transfer::actions::tests::restart_reports_interrupted_cleanup_and_preserves_remaining_files"])
            .env("FROST_TEST_CRASH_CLEANUP", &state)
            .output().unwrap();
        assert_eq!(child.status.code(), Some(65), "{}", String::from_utf8_lossy(&child.stderr));
        let folder = std::fs::read_dir(&output).unwrap().next().unwrap().unwrap()
            .path().canonicalize().unwrap();
        let id = inspect_bytes(bytes).unwrap().id;
        assert!(crate::transfer::queue::Store::open(&state, &output)
            .unwrap().entries.iter().any(|entry| entry.id == id));

        tauri::async_runtime::block_on(async {
            let restored = Library::new(output, state).await.unwrap();
            assert!(restored.rows().is_empty());
            assert!(restored.store.lock().unwrap().entries.is_empty());
            assert!(restored.network_warning.as_deref().unwrap().contains(&*folder.to_string_lossy()));
            assert_eq!(std::fs::read(folder.join("abc")).unwrap(), b"abc");
            restored.stop().await;
        });
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn remove_clears_recheck_error_even_without_journal() {
        let root = std::env::temp_dir().join(format!(
            "frost-recheck-ghost-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        tauri::async_runtime::block_on(async {
            let library = Library::new(root.join("downloads"), root.join("state"))
                .await
                .unwrap();
            let bytes = b"d4:infod6:lengthi3e4:name3:abc12:piece lengthi16384e6:pieces20:xxxxxxxxxxxxxxxxxxxxee".to_vec();
            let added = add_bytes(&library, bytes, None, None, None, None).await.unwrap();
            let hash = parse_id(&added.id).unwrap();
            library
                .session
                .get(hash.into())
                .unwrap()
                .wait_until_initialized()
                .await
                .unwrap();

            let _ = library.record_recheck(&added.id, Err("Ошибка проверки.".into()));
            library.tick_queue().await.unwrap();
            let handle = library.session.get(hash.into()).unwrap();
            assert!(matches!(handle.stats().state, TorrentStatsState::Paused));
            drop(handle);
            assert!(!library.state.join(format!("{}.recheck", added.id)).exists());
            assert_eq!(library.rows().len(), 1);
            assert_eq!(library.rows()[0].status, "error");

            library.remove(&added.id, false).await.unwrap();
            assert!(library.rows().is_empty());
            library.stop().await;
        });
        std::fs::remove_dir_all(root).unwrap();
    }
}
