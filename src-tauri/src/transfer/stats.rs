use super::{Library, Torrent};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use librqbit::{ManagedTorrent, TorrentStatsState};

#[cfg(feature = "qa-controls")]
pub(super) fn trace_latency(
    command: &str,
    start: std::time::Instant,
    acquired: std::time::Instant,
) {
    use std::{io::Write, path::PathBuf};
    let held = acquired.elapsed();
    if std::env::var_os("FROST_LATENCY_ONLY").as_deref() != Some(std::ffi::OsStr::new("1")) {
        return;
    }
    let Some(profile) = std::env::var_os("FROST_PROFILE_DIR").map(PathBuf::from) else {
        return;
    };
    if profile.is_absolute() {
        if let Ok(mut file) = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(profile.join("latency.csv"))
        {
            let _ = writeln!(file, "{command},{},{}", (acquired - start).as_micros(), held.as_micros());
        }
    }
}

fn transfer_estimates(
    downloading: bool,
    remaining: u64,
    download_bps: u64,
    downloaded: u64,
    uploaded: u64,
) -> (Option<u64>, Option<f64>) {
    let eta = (downloading && download_bps > 0).then(|| remaining.div_ceil(download_bps));
    let ratio = (downloaded > 0).then(|| uploaded as f64 / downloaded as f64);
    (eta, ratio)
}

pub(super) fn snapshot(handle: &ManagedTorrent) -> Torrent {
    let stats = handle.summary_stats();
    let (download_bps, upload_bps, peers) = stats.live.as_ref().map_or((0, 0, None), |live| {
        (
            bytes_per_second(live.download_speed.mbps),
            bytes_per_second(live.upload_speed.mbps),
            Some(live.snapshot.peer_stats.live as usize),
        )
    });
    let status = match stats.state {
        TorrentStatsState::Initializing { .. } => "checking",
        TorrentStatsState::Live if stats.finished => "seeding",
        TorrentStatsState::Live => "downloading",
        TorrentStatsState::Paused => "paused",
        TorrentStatsState::Error => "error",
    };
    let id = handle.info_hash().as_string();
    let (eta_seconds, ratio) = transfer_estimates(
        status == "downloading",
        stats.total_bytes.saturating_sub(stats.progress_bytes),
        download_bps,
        stats.progress_bytes,
        stats.uploaded_bytes,
    );
    Torrent {
        name: handle.name().unwrap_or_else(|| id.clone()),
        id,
        status,
        total_bytes: stats.total_bytes,
        downloaded_bytes: stats.progress_bytes,
        uploaded_bytes: stats.uploaded_bytes,
        download_bps,
        upload_bps,
        peers,
        seeds: stats.live.as_ref().map(|live| live.snapshot.peer_stats.live_seeders as usize),
        eta_seconds,
        ratio,
        queue_position: None,
        sort_key: handle.id(),
        error: stats.error,
    }
}

fn bytes_per_second(mib_per_second: f64) -> u64 {
    (mib_per_second * 1_048_576.0) as u64
}

#[derive(Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Stats {
    download_bps: u64,
    upload_bps: u64,
    downloaded_bytes: u64,
    uploaded_bytes: u64,
    active_downloads: usize,
}

impl Library {
    pub(crate) async fn wait_snapshot_request(&self) {
        self.snapshot_requested.notified().await;
    }

    pub(super) fn stats(&self, active_downloads: usize) -> Stats {
        let snapshot = self.session.stats_snapshot();
        Stats {
            download_bps: bytes_per_second(snapshot.download_speed.mbps),
            upload_bps: bytes_per_second(snapshot.upload_speed.mbps),
            downloaded_bytes: snapshot.counters.fetched_bytes,
            uploaded_bytes: snapshot.counters.uploaded_bytes,
            active_downloads,
        }
    }
}

#[derive(Clone, PartialEq, Serialize)]
pub(crate) struct Snapshot {
    torrents: Vec<Torrent>,
    stats: Stats,
}

impl Library {
    pub(crate) fn desktop_activity(&self, observed: &HashSet<String>) -> (usize, HashMap<String, Option<String>>) {
        self.session.with_torrents(|entries| {
            let mut active = 0;
            let mut completions = HashMap::new();
            for (_, handle) in entries {
                let id = handle.info_hash().as_string();
                let mut name = None;
                if let Some(live) = handle.live() {
                    if let Some(progress) = live.get_hns() {
                        if !progress.finished() {
                            active += 1;
                        } else if !observed.contains(&id) && live.get_downloaded_bytes() > 0 {
                            name = Some(handle.name().unwrap_or_else(|| id.clone()));
                        }
                    }
                }
                // Keep paused and previously notified IDs until the torrent is removed.
                completions.insert(id, name);
            }
            (active, completions)
        })
    }

    pub fn active_downloads(&self) -> usize {
        self.session.with_torrents(|entries| entries.filter(|(_, handle)| {
            handle.live().and_then(|live| live.get_hns()).is_some_and(|progress| !progress.finished())
        }).count())
    }

    pub(super) fn rows(&self) -> Vec<Torrent> {
        let mut torrents = self.collect_rows();
        Self::order_rows(&mut torrents);
        torrents
    }

    pub(super) fn collect_rows(&self) -> Vec<Torrent> {
        let mut torrents: Vec<_> = self.session.with_torrents(|entries| {
            entries.map(|(_, handle)| snapshot(handle)).collect()
        });
        for (id, error) in self.recheck_errors.lock().unwrap().iter() {
            if let Some(torrent) = torrents.iter_mut().find(|torrent| torrent.id == *id) {
                torrent.status = "error";
                torrent.error = Some(error.clone());
            } else {
                torrents.push(Torrent {
                    id: id.clone(), name: id.clone(), status: "error", total_bytes: 0,
                    downloaded_bytes: 0, uploaded_bytes: 0, download_bps: 0, upload_bps: 0,
                    peers: None, seeds: None, eta_seconds: None, ratio: None, queue_position: None, sort_key: u32::MAX as usize,
                    error: Some(error.clone()),
                });
            }
        }
        self.annotate_queue(&mut torrents);
        torrents
    }

    pub(crate) fn try_snapshot(&self) -> Option<Snapshot> {
        let mut snapshot = {
            let _guard = self.mutations.try_lock().ok()?;
            self.collect_snapshot()
        };
        Self::order_rows(&mut snapshot.torrents);
        Some(snapshot)
    }

    pub(crate) async fn initial_snapshot(&self) -> Snapshot {
        let mut snapshot = {
            let _guard = self.mutations.lock().await;
            self.collect_snapshot()
        };
        Self::order_rows(&mut snapshot.torrents);
        snapshot
    }

    fn collect_snapshot(&self) -> Snapshot {
        let torrents = self.collect_rows();
        let active_downloads = torrents.iter().filter(|row| row.status == "downloading").count();
        Snapshot { torrents, stats: self.stats(active_downloads) }
    }
}

#[cfg(test)]
mod stats_tests {
    use super::{bytes_per_second, transfer_estimates};

    #[test]
    fn estimates_handle_unknown_values_and_round_eta_up() {
        assert_eq!(transfer_estimates(true, 101, 50, 200, 50), (Some(3), Some(0.25)));
        assert_eq!(transfer_estimates(true, 101, 0, 0, 0), (None, None));
        assert_eq!(transfer_estimates(false, 0, 50, 200, 0), (None, Some(0.0)));
    }

    #[test]
    fn reports_bytes_per_second() {
        assert_eq!(bytes_per_second(0.0), 0);
        assert_eq!(bytes_per_second(0.5), 524_288);
        assert_eq!(bytes_per_second(1.0), 1_048_576);
    }
}
