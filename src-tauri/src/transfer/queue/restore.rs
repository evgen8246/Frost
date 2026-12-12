use super::{Entry, Store};
use crate::transfer::{message, parse_id};
use std::{collections::HashSet, path::Path};

/// Extracts `(position, entry)` pairs from librqbit's session file and marks every torrent
/// as paused in `saved`. The second value tells whether `saved` was modified.
fn read_legacy(saved: &mut serde_json::Value) -> Result<(Vec<(usize, Entry)>, bool), String> {
    let torrents = saved
        .get_mut("torrents")
        .and_then(|v| v.as_object_mut())
        .ok_or("Некорректный профиль librqbit.")?;
    let mut legacy = Vec::new();
    let mut changed = false;
    for (key, value) in torrents {
        let id = value["info_hash"]
            .as_str()
            .ok_or("Некорректный infohash в профиле.")?
            .to_owned();
        parse_id(&id)?;
        let paused = value["is_paused"]
            .as_bool()
            .ok_or("Неизвестное состояние в профиле.")?;
        legacy.push((key.parse::<usize>().map_err(message)?, Entry { id, paused }));
        if !paused {
            value["is_paused"] = true.into();
            changed = true;
        }
    }
    Ok((legacy, changed))
}

// SQLite owns priority and explicit pauses. Append any missing engine entries in
// session order, once per hash. Keep interrupted rechecks even without an engine handle.
fn restored_entries(current: &[Entry], legacy: &[(usize, Entry)], state: &Path) -> Vec<Entry> {
    let mut missing: HashSet<_> = legacy.iter().map(|(_, entry)| entry.id.as_str()).collect();
    let mut entries = Vec::with_capacity(missing.len());
    for entry in current {
        if missing.remove(entry.id.as_str()) || state.join(format!("{}.recheck", entry.id)).exists()
        {
            entries.push(entry.clone());
        }
    }
    for (_, entry) in legacy {
        if missing.remove(entry.id.as_str()) {
            entries.push(entry.clone());
        }
    }
    entries
}

impl Store {
    // Capture legacy explicit pauses before making restored engine handles start paused.
    // The queue table is the source of truth, so a session file that cannot be understood
    // (for example after an engine upgrade) only costs the legacy pause flags.
    pub fn prepare_restore(&mut self, state: &Path) -> Result<(), String> {
        let file = state.join("session.json");
        let bytes = match std::fs::read(&file) {
            Ok(bytes) => bytes,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(()),
            Err(e) => return Err(message(e)),
        };
        let parsed = serde_json::from_slice::<serde_json::Value>(&bytes)
            .map_err(message)
            .and_then(|mut saved| read_legacy(&mut saved).map(|legacy| (saved, legacy)));
        let (saved, (mut legacy, changed)) = match parsed {
            Ok(parsed) => parsed,
            Err(error) => {
                self.warnings.push(format!(
                    "Не удалось разобрать сохранённую сессию librqbit ({error}). Очередь и паузы восстановлены из базы Frost."
                ));
                return Ok(());
            }
        };
        legacy.sort_by_key(|(position, _)| *position);
        self.replace(restored_entries(&self.entries, &legacy, state))?;
        if changed {
            let temp = state.join("session-queue.tmp");
            let mut out = std::fs::File::create(&temp).map_err(message)?;
            serde_json::to_writer(&mut out, &saved).map_err(message)?;
            out.sync_all().map_err(message)?;
            drop(out);
            std::fs::rename(temp, file).map_err(message)?;
        }
        Ok(())
    }
}
