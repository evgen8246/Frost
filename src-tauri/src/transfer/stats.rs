use super::{Library, Torrent};
use serde::Serialize;
use librqbit::{ManagedTorrent, TorrentStatsState};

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
    let stats = handle.stats();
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
        seeds: None,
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

#[derive(Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Stats {
    download_bps: u64,
    upload_bps: u64,
    downloaded_bytes: u64,
    uploaded_bytes: u64,
    active_downloads: usize,
}

impl Library {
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

#[derive(Clone, Serialize)]
pub(crate) struct Snapshot {
    torrents: Vec<Torrent>,
    stats: Stats,
}

impl Library {
    pub(crate) fn try_snapshot(&self) -> Option<Snapshot> {
        let _guard = self.mutations.try_lock().ok()?;
        let torrents = self.rows();
        let active_downloads = torrents.iter().filter(|row| row.status == "downloading").count();
        Some(Snapshot { torrents, stats: self.stats(active_downloads) })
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
