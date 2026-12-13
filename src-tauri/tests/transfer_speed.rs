// Cargo does not run dependency unit tests when testing the Frost application.
// Exercise the same sampling configuration against the patched core used by Frost.
use librqbit_core::speed_estimator::SpeedEstimator;

#[path = "../vendor/librqbit/src/torrent_state/live/speed.rs"]
mod speed;
