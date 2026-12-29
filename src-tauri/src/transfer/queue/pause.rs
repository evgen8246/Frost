use super::Entry;
use std::collections::HashSet;

pub(super) struct PausePlan {
    pub changes: Vec<usize>,
    pub missing: bool,
}

// Indices are valid only while the caller holds the store lock.
// A stale selection can still apply to the rows that remain in the queue.
pub(super) fn plan_pause(
    entries: &[Entry],
    mut targets: Option<HashSet<String>>,
    paused: bool,
) -> Result<PausePlan, String> {
    let mut changes = Vec::new();
    let mut matched = false;
    for (index, entry) in entries.iter().enumerate() {
        if targets.as_mut().is_none_or(|ids| ids.remove(&entry.id)) {
            matched = true;
            if entry.paused != paused {
                changes.push(index);
            }
        }
    }
    if targets.is_some() && !matched {
        return Err("Торрент не найден.".into());
    }
    Ok(PausePlan {
        changes,
        missing: targets.is_some_and(|ids| !ids.is_empty()),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn partial_match_counts_rows_already_in_the_requested_state() {
        let entries = [Entry { id: "a".into(), paused: true }];
        let targets = Some(HashSet::from(["a".into(), "gone".into()]));
        let plan = plan_pause(&entries, targets, true).unwrap();
        assert!(plan.changes.is_empty());
        assert!(plan.missing);
    }

    #[test]
    fn empty_library_accepts_only_the_global_request() {
        let plan = plan_pause(&[], None, false).unwrap();
        assert!(plan.changes.is_empty());
        assert!(!plan.missing);
        assert!(plan_pause(&[], Some(HashSet::from(["gone".into()])), false).is_err());
    }
}
