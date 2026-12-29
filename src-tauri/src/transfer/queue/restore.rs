use super::{Entry, Store};
use crate::transfer::{message, parse_id};
use std::{
    collections::HashSet,
    fs::File,
    io::{BufWriter, Write},
    path::Path,
};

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
fn restored_entries(current: &[Entry], legacy: &[(usize, Entry)], state: &Path) -> Result<Vec<Entry>, String> {
    let mut missing: HashSet<_> = legacy.iter().map(|(_, entry)| entry.id.as_str()).collect();
    let mut entries = Vec::with_capacity(missing.len());
    for entry in current {
        if missing.remove(entry.id.as_str())
            || state.join(format!("{}.recheck", entry.id)).try_exists().map_err(message)?
        {
            entries.push(entry.clone());
        }
    }
    for (_, entry) in legacy {
        if missing.remove(entry.id.as_str()) {
            entries.push(entry.clone());
        }
    }
    Ok(entries)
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

    // Only discard add journals after a successful restore from a trusted session.
    pub(in crate::transfer) fn apply(
        self,
        store: &mut Store,
        state: &Path,
    ) -> Result<(), String> {
        let restore_additions = !matches!(&self, Self::Invalid(_));
        self.apply_queue(store, state)?;
        if restore_additions {
            for entry in std::fs::read_dir(state).map_err(message)? {
                let path = entry.map_err(message)?.path();
                if path.extension().is_some_and(|extension| extension == "adding")
                    && path.file_stem().and_then(|stem| stem.to_str()).is_some_and(|id| parse_id(id).is_ok())
                {
                    let _ = std::fs::remove_file(path);
                }
            }
        }
        Ok(())
    }

    fn apply_queue(self, store: &mut Store, state: &Path) -> Result<(), String> {
        let (legacy, original, rewrite) = match self {
            Self::Missing => {
                let mut entries = Vec::with_capacity(store.entries.len());
                for entry in &store.entries {
                    let id = &entry.id;
                    if parse_id(id).is_ok()
                        && state.join(format!("{id}.adding")).try_exists().map_err(message)?
                        && !state.join(format!("{id}.recheck")).try_exists().map_err(message)?
                    {
                        continue;
                    }
                    entries.push(entry.clone());
                }
                if entries == store.entries {
                    return Ok(());
                }
                return store.replace_checked(entries, rusqlite::TransactionBehavior::Exclusive, || {
                    if state.join("session.json").try_exists().map_err(message)? {
                        return Err("Файл сессии появился во время запуска. Перезапустите Frost.".into());
                    }
                    Ok(())
                });
            }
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
        // Acquire the SQLite write lock before validating the source. A
        // non-Frost writer can ignore session.lock while SQLite is busy.
        let file = state.join("session.json");
        let validate = || {
            if std::fs::read(&file).map_err(message)? != original {
                return Err("Файл сессии изменился во время запуска. Перезапустите Frost.".into());
            }
            Ok(())
        };
        let entries = restored_entries(&store.entries, &legacy, state)?;
        let commit =
            || store.replace_checked(entries, rusqlite::TransactionBehavior::Exclusive, validate);
        let Some(saved) = rewrite else {
            return commit();
        };

        // Serialize before taking the SQLite lock. A buffered writer avoids a
        // separate filesystem call for every JSON token in a large session.
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_err(message)?
            .as_nanos();
        let temp = state.join(format!("session-queue-{stamp}.tmp"));
        let output = File::create_new(&temp).map_err(message)?;
        let result = (|| {
            let mut writer = BufWriter::new(output);
            serde_json::to_writer(&mut writer, &saved).map_err(message)?;
            writer.flush().map_err(message)?;
            writer.get_ref().sync_all().map_err(message)?;
            drop(writer);
            commit()?;
            validate()?;
            std::fs::rename(&temp, &file).map_err(message)
        })();
        if result.is_err() {
            let _ = std::fs::remove_file(temp);
        }
        result
    }
}
