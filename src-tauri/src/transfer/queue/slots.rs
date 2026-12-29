/// One pass over the queue in priority order. Completed seeds need no download slot.
pub(super) struct DownloadSlots(pub(super) u32);

pub(super) struct Candidate {
    pub(super) selected: bool,
    pub(super) paused: bool,
    pub(super) failed_recheck: bool,
    pub(super) finished: bool,
}

impl DownloadSlots {
    pub(super) fn admit(&mut self, item: Candidate) -> bool {
        if !item.selected || item.paused || item.failed_recheck {
            return false;
        }
        if item.finished {
            return true;
        }
        if self.0 == 0 {
            return false;
        }
        self.0 -= 1;
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const READY: Candidate = Candidate {
        selected: true,
        paused: false,
        failed_recheck: false,
        finished: false,
    };

    #[test]
    fn seeds_bypass_the_limit_without_consuming_it() {
        let mut slots = DownloadSlots(1);
        assert!(slots.admit(Candidate { finished: true, ..READY }));
        assert!(slots.admit(READY));
        assert!(!slots.admit(READY));
        assert!(slots.admit(Candidate { finished: true, ..READY }));
        assert!(!slots.admit(READY));
    }

    #[test]
    fn blocked_rows_never_take_priority_even_when_complete() {
        let mut slots = DownloadSlots(1);
        for finished in [false, true] {
            assert!(!slots.admit(Candidate { selected: false, finished, ..READY }));
            assert!(!slots.admit(Candidate { paused: true, finished, ..READY }));
            assert!(!slots.admit(Candidate { failed_recheck: true, finished, ..READY }));
        }
        assert!(slots.admit(READY));
        assert!(!slots.admit(READY));
    }
}
