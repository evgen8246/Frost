use super::in_queue;
use crate::transfer::{message, parse_id, Library, Torrent};
use librqbit::TorrentStatsState;
use std::collections::HashMap;

impl Library {
    pub(in crate::transfer) fn queue_snapshot(&self, torrents: &mut [Torrent]) {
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
            (store.entries.clone(), store.settings.max_active_downloads)
        };
        let handles: HashMap<_, _> = self.session.with_torrents(|torrents| {
            torrents
                .map(|(_, handle)| (handle.info_hash().as_string(), handle.clone()))
                .collect()
        });
        let rechecking = self.rechecking.lock().unwrap().clone();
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
            let stats = handle.stats();
            if matches!(stats.state, TorrentStatsState::Error) {
                continue;
            }
            let run = !entry.paused && (stats.finished || slots > 0);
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
        for handle in pause {
            self.session.pause(handle).await.map_err(message)?;
        }
        for handle in resume {
            self.session.unpause(handle).await.map_err(message)?;
        }
        Ok(())
    }

    pub async fn tick_queue(&self) -> Result<(), String> {
        let Ok(_guard) = self.mutations.try_lock() else {
            return Ok(());
        };
        self.schedule_locked().await
    }

    pub(in crate::transfer) async fn set_paused(
        &self,
        id: Option<&str>,
        pause: bool,
    ) -> Result<(), String> {
        let _guard = self.mutations.lock().await;
        let target = id.map(parse_id).transpose()?.map(|hash| hash.as_string());
        {
            let mut store = self.store.lock().unwrap();
            let mut entries = store.entries.clone();
            if target
                .as_ref()
                .is_some_and(|id| !entries.iter().any(|e| &e.id == id))
            {
                return Err("Торрент не найден.".into());
            }
            for entry in &mut entries {
                if target.as_ref().is_none_or(|id| *id == entry.id) {
                    entry.paused = pause;
                }
            }
            store.replace(entries)?;
        }
        self.schedule_locked().await
    }
}
