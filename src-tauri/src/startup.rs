// Only the installed-resource probe opts in. No profile paths or transfer data
// are included in the report, and a reused profile cannot overwrite a report.
use std::fs::File;
use std::io::Write;
use std::path::PathBuf;
use std::time::Instant;

pub(crate) struct Clock {
    start: Instant,
    built: u128,
}

impl Clock {
    pub(crate) fn new(start: Instant) -> Self {
        Self {
            start,
            built: start.elapsed().as_millis(),
        }
    }
}

pub(crate) struct StartupTiming {
    profile: PathBuf,
    start: Instant,
    built: u128,
    setup: u128,
    library: u128,
    desktop: u128,
}

impl StartupTiming {
    pub(crate) fn new(clock: &Clock, setup: Instant, library: Instant) -> Option<Self> {
        if std::env::var("FROST_STARTUP_TIMING").as_deref() != Ok("1") {
            return None;
        }
        let profile = PathBuf::from(std::env::var_os("FROST_PROFILE_DIR")?);
        let start = clock.start;
        profile.is_absolute().then(|| Self {
            profile,
            start,
            built: clock.built,
            setup: setup.duration_since(start).as_millis(),
            library: library.duration_since(start).as_millis(),
            desktop: start.elapsed().as_millis(),
        })
    }

    pub(crate) fn record(&self, entry_ms: u64, ready_ms: u64) {
        let elapsed = self.start.elapsed().as_millis();
        if let Ok(mut file) = File::create_new(self.profile.join("startup-ms.txt")) {
            let _ = writeln!(
                file,
                "built={} setup={} library={} desktop={} commit={} webEntry={} webReady={}",
                self.built, self.setup, self.library, self.desktop, elapsed, entry_ms, ready_ms
            );
        }
    }
}
