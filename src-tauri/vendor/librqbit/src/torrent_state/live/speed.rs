use super::SpeedEstimator;
use std::time::Duration;

pub(super) const SAMPLE_INTERVAL: Duration = Duration::from_millis(100);
const WINDOW: Duration = Duration::from_secs(2);

pub(super) fn estimator() -> SpeedEstimator {
    // The estimator counts snapshots, even though its parameter is named window_seconds.
    SpeedEstimator::new((WINDOW.as_millis() / SAMPLE_INTERVAL.as_millis()) as usize)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    const MIB: u64 = 1024 * 1024;

    #[test]
    fn reports_steady_transfer_before_the_window_fills_and_decays_after_idle() {
        let speed = estimator();
        let start = Instant::now();
        speed.add_snapshot(0, None, start);
        speed.add_snapshot(2 * MIB, None, start + SAMPLE_INTERVAL);
        assert_eq!(speed.bps(), 20 * MIB);
        for tick in 2..=21 {
            speed.add_snapshot(2 * MIB, None, start + SAMPLE_INTERVAL * tick);
        }
        assert_eq!(speed.bps(), 0);
    }

    #[test]
    fn averages_bursts_without_changing_the_byte_rate() {
        for burst_ticks in [5, 10] {
            let speed = estimator();
            let start = Instant::now();
            let mut bytes = 0;
            for tick in 0..=100 {
                if tick > 0 && (tick - 1) % (2 * burst_ticks) < burst_ticks {
                    bytes += 4 * MIB;
                }
                speed.add_snapshot(bytes, None, start + SAMPLE_INTERVAL * tick);
                if tick >= 20 {
                    assert_eq!(speed.bps(), 20 * MIB);
                }
            }
        }
    }

    #[test]
    fn uses_actual_elapsed_time_when_the_timer_runs_late() {
        let speed = estimator();
        let start = Instant::now();
        for tick in 0..=40 {
            let elapsed = Duration::from_millis(tick * 107);
            speed.add_snapshot(tick * 107_000, None, start + elapsed);
        }
        assert_eq!(speed.bps(), 1_000_000);
    }
}
