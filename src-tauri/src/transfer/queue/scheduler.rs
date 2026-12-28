use super::in_queue;
use crate::transfer::{message, parse_id, Library, Torrent};
use librqbit::TorrentStatsState;
use std::collections::{HashMap, HashSet};

impl Library {
    pub(in crate::transfer) fn annotate_queue(&self, torrents: &mut [Torrent]) {
        let store = self.store.lock().unwrap();
        let index: HashMap<_, _> = store
            .entries
            .iter()
            .enumerate()
            .map(|(i, e)| (e.id.as_str(), (i, e.paused)))
            .collect();
        for torrent in torrents.iter_mut() {
            if let Some(&(position, paused)) = index.get(torrent.id.as_str()) {
                torrent.sort_key = position;
                if torrent.status == "paused" && !paused && in_queue(torrent) {
                    torrent.status = "queued";
                }
            }
        }
    }

    pub(in crate::transfer) fn order_rows(torrents: &mut [Torrent]) {
        torrents.sort_by_key(|t| (!in_queue(t), t.sort_key));
        // Number only the queue members, so the value is a valid argument for `move_torrent`.
        let mut next = 0;
        for torrent in torrents.iter_mut() {
            torrent.queue_position = in_queue(torrent).then(|| {
                next += 1;
                next - 1
            });
        }
    }

    pub(in crate::transfer) async fn schedule_locked(&self) -> Result<(), String> {
        let (entries, cap) = {
            let store = self.store.lock().unwrap();
            if store.entries.is_empty() {
                return Ok(());
            }
            (store.entries.clone(), store.settings.max_active_downloads)
        };
        let handles: HashMap<_, _> = self.session.with_torrents(|torrents| {
            torrents
                .map(|(_, handle)| (handle.info_hash().as_string(), handle.clone()))
                .collect()
        });
        let rechecking = self.rechecking.lock().unwrap().clone();
        let failed: HashSet<_> = self.recheck_errors.lock().unwrap().keys().cloned().collect();
        let mut slots = cap;
        let mut pause = Vec::new();
        let mut resume = Vec::new();
        for entry in entries {
            // A torrent being rescanned is switched on by the recheck itself when it is done.
            if rechecking.contains(&entry.id) {
                continue;
            }
            let Some(handle) = handles.get(&entry.id) else {
                continue;
            };
            let stats = handle.summary_stats();
            if matches!(stats.state, TorrentStatsState::Error) {
                continue;
            }
            let run = handle.has_selected_files() && !entry.paused && !failed.contains(&entry.id)
                && (stats.finished || slots > 0);
            if run && !stats.finished {
                slots -= 1;
            }
            match (run, stats.state) {
                (false, TorrentStatsState::Live) => pause.push(handle),
                (true, TorrentStatsState::Paused) => resume.push(handle),
                _ => {}
            }
        }
        // Demote before promoting so changing priority cannot temporarily exceed the limit.
        let mut first_error = None;
        for handle in pause {
            if let Err(error) = self.session.pause(handle).await {
                first_error.get_or_insert_with(|| message(error));
            }
        }
        if let Some(error) = first_error {
            return Err(error);
        }
        for handle in resume {
            if let Err(error) = self.session.unpause(handle).await {
                first_error.get_or_insert_with(|| message(error));
            }
        }
        first_error.map_or(Ok(()), Err)
    }

    pub async fn tick_queue(&self) -> Result<(), String> {
        let Ok(guard) = self.mutations.try_lock() else {
            return Ok(());
        };
        if *guard == crate::transfer::SessionState::Stopped {
            return Ok(());
        }
        self.schedule_locked().await
    }

    pub(in crate::transfer) async fn set_paused(
        &self,
        ids: Option<&[String]>,
        pause: bool,
    ) -> Result<(), String> {
        // Only the tray targets the entire library. A toolbar snapshot may be empty or stale.
        let mut targets = match ids {
            Some([]) => return Ok(()),
            Some(ids) => Some(
                ids.iter()
                    .map(|id| parse_id(id).map(|hash| hash.as_string()))
                    .collect::<Result<HashSet<_>, _>>()?,
            ),
            None => None,
        };
        #[cfg(feature = "qa-controls")]
        let start = std::time::Instant::now();
        let _guard = self.begin_mutation().await?;
        #[cfg(feature = "qa-controls")]
        let acquired = std::time::Instant::now();
        {
            let mut store = self.store.lock().unwrap();
            let mut changes = Vec::new();
            let mut matched = false;
            for (index, entry) in store.entries.iter().enumerate() {
                if targets.as_mut().is_none_or(|ids| ids.remove(&entry.id)) {
                    matched = true;
                    if entry.paused != pause {
                        changes.push(index);
                    }
                }
            }
            if targets.is_some() && !matched {
                return Err("Торрент не найден.".into());
            }
            store.update_paused(&changes, pause)?;
        }
        let result = self.schedule_locked().await;
        drop(_guard);
        self.snapshot_requested.notify_one();
        #[cfg(feature = "qa-controls")]
        crate::transfer::stats::trace_latency(
            if pause { "pause" } else { "resume" }, start, acquired
        );
        result?;
        // As with individual requests, keep successful changes if another row disappeared.
        if targets.is_some_and(|ids| !ids.is_empty()) {
            return Err("Торрент не найден.".into());
        }
        Ok(())
    }
}
