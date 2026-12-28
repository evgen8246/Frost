use super::{inspect_bytes, message, parse_id, selected_indices, Details, Library, TorrentFile};
use librqbit::{ManagedTorrent, TorrentStatsState};
use std::{collections::HashSet, sync::Arc};

impl Library {
    pub(super) fn torrent_handle(&self, id: &str) -> Result<Arc<ManagedTorrent>, String> {
        self.session
            .get(parse_id(id)?.into())
            .ok_or_else(|| "Торрент не найден.".into())
    }

    pub(super) async fn details(&self, id: &str) -> Result<Details, String> {
        #[cfg(feature = "qa-controls")]
        let start = std::time::Instant::now();
        let guard = self.mutations.lock().await;
        #[cfg(feature = "qa-controls")]
        let acquired = std::time::Instant::now();
        let handle = self.torrent_handle(id)?;
        let mut rows = self.collect_rows();
        let progress = handle.stats().file_progress;
        let selected = handle.only_files();
        let bytes = handle
            .with_metadata(|metadata| metadata.torrent_bytes.clone())
            .map_err(message)?;
        drop(guard);
        #[cfg(feature = "qa-controls")]
        super::stats::trace_latency("details", start, acquired);

        Self::order_rows(&mut rows);
        let hash = handle.info_hash().as_string();
        let torrent = rows
            .into_iter()
            .find(|row| row.id == hash)
            .ok_or("Торрент не найден.")?;
        let mut files = inspect_bytes(&bytes)?.files;
        let selection = selected
            .map(|items| items.into_iter().collect::<HashSet<_>>());
        for file in &mut files {
            if let Some(selection) = &selection {
                file.selected = selection.contains(&file.index);
            }
            let raw_progress = progress.get(file.index).copied().unwrap_or(0);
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

    pub(super) async fn set_selection(
        &self,
        id: &str,
        selected_files: Vec<usize>,
    ) -> Result<Option<String>, String> {
        let handle = self.torrent_handle(id)?;
        let id = handle.info_hash().as_string();
        let selection = selected_indices(&torrent_files(&handle)?, Some(selected_files))?;
        let guard = self.begin_mutation().await?;
        // Removal and re-addition can replace the handle while metadata is parsed.
        if !Arc::ptr_eq(&handle, &self.torrent_handle(&id)?) {
            return Err("Раздача изменилась. Откройте её снова.".into());
        }
        if self.rechecking.lock().unwrap().contains(&id)
            || self
                .state
                .join(format!("{id}.recheck"))
                .try_exists()
                .map_err(message)?
            || matches!(handle.summary_stats().state, TorrentStatsState::Initializing { .. })
        {
            return Err("Дождитесь завершения проверки файлов.".into());
        }
        if handle.only_files().as_ref() == Some(&selection) {
            return Ok(None);
        }
        let selection = selection.into_iter().collect();
        // Apply the selection off the network. The scheduler restores the user's
        // pause intent and enforces the active limit after the save or rollback.
        if matches!(handle.summary_stats().state, TorrentStatsState::Live) {
            self.session.pause(&handle).await.map_err(message)?;
        }
        let save = self.session.update_only_files(&handle, &selection).await;
        let scheduling_error = self.schedule_locked().await.err();
        drop(guard);
        self.snapshot_requested.notify_one();
        save.map_err(|error| format!("Не удалось изменить выбор файлов. {error:#}"))?;
        Ok(scheduling_error)
    }
}

fn torrent_files(handle: &ManagedTorrent) -> Result<Vec<TorrentFile>, String> {
    let bytes = handle
        .with_metadata(|metadata| metadata.torrent_bytes.clone())
        .map_err(message)?;
    Ok(inspect_bytes(&bytes)?.files)
}
