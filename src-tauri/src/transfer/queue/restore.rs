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

// Read under the profile lock while WebView2 starts. Applying the plan is a
// separate step so a failed window launch never migrates the queue or session.
pub(in crate::transfer) enum RestorePlan {
    Missing,
    Invalid(String),
    Ready {
        legacy: Vec<(usize, Entry)>,
        original: Vec<u8>,
        rewrite: Option<serde_json::Value>,
    },
}

impl RestorePlan {
    pub(in crate::transfer) fn read(state: &Path) -> Result<Self, String> {
        let file = state.join("session.json");
        let bytes = match std::fs::read(&file) {
            Ok(bytes) => bytes,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Self::Missing),
            Err(e) => return Err(message(e)),
        };
        let parsed = serde_json::from_slice::<serde_json::Value>(&bytes)
            .map_err(message)
            .and_then(|mut saved| read_legacy(&mut saved).map(|legacy| (saved, legacy)));
        match parsed {
            Err(error) => Ok(Self::Invalid(error)),
            Ok((saved, (mut legacy, changed))) => {
                legacy.sort_by_key(|(position, _)| *position);
                Ok(Self::Ready {
                    legacy,
                    original: bytes,
                    rewrite: changed.then_some(saved),
                })
            }
        }
    }

    pub(in crate::transfer) fn apply(self, store: &mut Store, state: &Path) -> Result<(), String> {
        let (legacy, original, rewrite) = match self {
            Self::Missing => return Ok(()),
            Self::Invalid(error) => {
                store.warnings.push(format!(
                    "Не удалось разобрать сохранённую сессию librqbit ({error}). Очередь и паузы восстановлены из базы Frost."
                ));
                return Ok(());
            }
            Self::Ready {
                legacy,
                original,
                rewrite,
            } => (legacy, original, rewrite),
        };
        // A non-Frost writer may ignore session.lock while WebView2 starts.
        // Never replace a different session with our previously parsed copy.
        let file = state.join("session.json");
        if std::fs::read(&file).map_err(message)? != original {
            return Err("Файл сессии изменился во время запуска. Перезапустите Frost.".into());
        }
        drop(original);
        store.replace(restored_entries(&store.entries, &legacy, state))?;
        if let Some(saved) = rewrite {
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
