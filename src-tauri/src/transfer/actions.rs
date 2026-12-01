use super::{
    inspect_bytes, message, parse_id, payload::Payload, selected_indices, Library, ManagedTorrent,
};
use librqbit::{AddTorrent, AddTorrentOptions, AddTorrentResponse, Api, TorrentStatsState};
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

fn output(library: &Library, handle: &ManagedTorrent) -> Result<PathBuf, String> {
    let details = Api::new(library.session.clone(), None)
        .api_torrent_details(handle.info_hash().into())
        .map_err(message)?;
    Ok(details.output_folder.into())
}

fn require_ready(handle: &ManagedTorrent) -> Result<(), String> {
    if matches!(handle.stats().state, TorrentStatsState::Initializing) {
        return Err("Дождитесь завершения проверки файлов.".into());
    }
    Ok(())
}

impl Library {
    pub(super) async fn remove(&self, id: &str, delete_files: bool) -> Result<(), String> {
        let hash = parse_id(id)?;
        let _guard = self.mutations.lock().await;
        let journal = self.state.join(format!("{}.recheck", hash.as_string()));
        if journal.try_exists().map_err(message)? {
            if delete_files {
                return Err("Сначала повторите незавершённую проверку.".into());
            }
            std::fs::remove_file(&journal).map_err(message)?;
            self.recheck_errors
                .lock()
                .unwrap()
                .remove(&hash.as_string());
        }
        let Some(handle) = self.session.get(hash.into()) else {
            return self.store.lock().unwrap().remove(&hash.as_string());
        };
        if delete_files {
            require_ready(&handle)?;
            let bytes = handle
                .with_metadata(|m| m.torrent_bytes.clone())
                .map_err(message)?;
            let preview = inspect_bytes(&bytes)?;
            let payload =
                Payload::open(&output(self, &handle)?, &preview.id, &preview.files, true)?;
            if matches!(handle.stats().state, TorrentStatsState::Live) {
                self.session.pause(&handle).await.map_err(message)?;
            }
            payload.delete_files()?;
        }
        self.session
            .delete(hash.into(), false)
            .await
            .map_err(message)?;
        self.store.lock().unwrap().remove(&hash.as_string())?;
        self.schedule_locked().await
    }

    pub(super) async fn recheck(&self, id: &str) -> Result<(), String> {
        let hash = parse_id(id)?;
        let _guard = self.mutations.lock().await;
        let journal = self.state.join(format!("{}.recheck", hash.as_string()));
        if journal.try_exists().map_err(message)? {
            let result = self.replay_recheck(&journal).await;
            return self.record_recheck(&hash.as_string(), result);
        }
        let handle = self.session.get(hash.into()).ok_or("Торрент не найден.")?;
        require_ready(&handle)?;
        let bytes = handle
            .with_metadata(|m| m.torrent_bytes.clone())
            .map_err(message)?;
        let operation = Recheck {
            output: output(self, &handle)?,
            selected: handle.only_files(),
            paused: self.store.lock().unwrap().entries.iter().find(|e| e.id == hash.as_string()).is_some_and(|e| e.paused),
            order: handle.id(),
        };
        let preview = inspect_bytes(&bytes)?;
        let payload = Payload::open(&operation.output, &preview.id, &preview.files, false)?;
        // Persist metainfo and intent before the engine forgets the original row.
        let temp = journal.with_extension("recheck.tmp");
        let mut file = std::fs::File::create(&temp).map_err(message)?;
        serde_json::to_writer(&mut file, &operation).map_err(message)?;
        file.write_all(b"\n")
            .and_then(|_| file.write_all(&bytes))
            .and_then(|_| file.sync_all())
            .map_err(message)?;
        drop(file);
        std::fs::rename(temp, &journal).map_err(message)?;
        let result = self
            .apply_recheck(&journal, operation, &bytes, payload)
            .await;
        self.record_recheck(&preview.id, result)
    }

    async fn replay_recheck(&self, journal: &Path) -> Result<(), String> {
        let data = std::fs::read(journal).map_err(message)?;
        let split = data
            .iter()
            .position(|c| *c == b'\n')
            .ok_or("Повреждена запись проверки.")?;
        let operation: Recheck = serde_json::from_slice(&data[..split]).map_err(message)?;
        let bytes = &data[split + 1..];
        let preview = inspect_bytes(bytes)?;
        if journal.file_stem().and_then(|n| n.to_str()) != Some(&preview.id) {
            return Err("Несовпадение идентификатора записи проверки.".into());
        }
        selected_indices(&preview.files, operation.selected.clone())?;
        let payload = Payload::open(&operation.output, &preview.id, &preview.files, false)?;
        self.apply_recheck(journal, operation, bytes, payload).await
    }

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
        if let Some(handle) = self.session.get(hash.into()) {
            if matches!(handle.stats().state, TorrentStatsState::Initializing) {
                let _ = handle.wait_until_initialized().await;
            }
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
                    output_folder: Some(
                        operation
                            .output
                            .to_str()
                            .ok_or("Некорректный путь.")?
                            .to_owned(),
                    ),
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
        // Keep the journal until the scan finishes: a crash mid-scan must restart it.
        handle.wait_until_initialized().await.map_err(message)?;
        drop(payload);
        self.store.lock().unwrap().insert(id, operation.paused)?;
        self.schedule_locked().await?;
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

    pub(super) async fn recover_rechecks(&self) -> Result<(), String> {
        for entry in std::fs::read_dir(&self.state).map_err(message)? {
            let path = entry.map_err(message)?.path();
            if path.extension().is_some_and(|ext| ext == "recheck") {
                let Some(id) = path.file_stem().and_then(|s| s.to_str()) else {
                    continue;
                };
                if parse_id(id).is_ok() {
                    let result = self.replay_recheck(&path).await;
                    let _ = self.record_recheck(id, result);
                }
            }
        }
        Ok(())
    }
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
            let added = add_bytes(&library, bytes, None, Some(vec![0]), None)
                .await
                .unwrap();
            let hash = parse_id(&added.id).unwrap();
            let handle = library.session.get(hash.into()).unwrap();
            handle.wait_until_initialized().await.unwrap();
            library.set_paused(Some(&added.id), true).await.unwrap();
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
}
