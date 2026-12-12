use super::{Entry, Settings};
use crate::transfer::{is_regular_directory, message};
use rusqlite::{params, Connection, OptionalExtension};
use std::path::Path;

/// Bump together with a migration step in `migrate`.
const SCHEMA_VERSION: i64 = 1;

pub(in crate::transfer) struct Store {
    db: Connection,
    pub settings: Settings,
    pub entries: Vec<Entry>,
    /// Recoverable problems found while opening the profile, to show to the user.
    pub warnings: Vec<String>,
}

fn migrate(db: &Connection) -> Result<(), String> {
    let version: i64 = db
        .query_row("PRAGMA user_version", [], |row| row.get(0))
        .map_err(message)?;
    if version > SCHEMA_VERSION {
        return Err("Профиль создан более новой версией Frost. Обновите приложение.".into());
    }
    // Add a `match version { .. }` step here for every future schema change. Version 0 is
    // either a new database or one created before versioning; the tables already match 1.
    if version < SCHEMA_VERSION {
        db.execute_batch(&format!("PRAGMA user_version = {SCHEMA_VERSION}"))
            .map_err(message)?;
    }
    Ok(())
}

fn write_settings(db: &Connection, settings: &Settings) -> Result<(), String> {
    let json = serde_json::to_string(settings).map_err(message)?;
    db.execute(
        "INSERT OR REPLACE INTO settings(id,value) VALUES (1,?1)",
        [json],
    )
    .map_err(message)?;
    Ok(())
}

impl Store {
    pub fn open(state: &Path, output: &Path) -> Result<Self, String> {
        let db = Connection::open(state.join("frost.sqlite3")).map_err(message)?;
        db.execute_batch("CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id=1), value TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS queue (hash TEXT PRIMARY KEY, position INTEGER NOT NULL UNIQUE, paused INTEGER NOT NULL);").map_err(message)?;
        migrate(&db)?;
        let saved: Option<String> = db
            .query_row("SELECT value FROM settings WHERE id=1", [], |row| {
                row.get(0)
            })
            .optional()
            .map_err(message)?;
        let mut warnings = Vec::new();
        let settings = match saved {
            Some(value) => match Settings::from_saved(&value, output) {
                Ok(settings) => settings,
                Err(error) => {
                    // Keep the unreadable text next to the profile and start from defaults
                    // instead of refusing to launch.
                    let backup = state.join("settings.invalid.json");
                    let _ = std::fs::write(&backup, &value);
                    let defaults = Settings::defaults(output);
                    write_settings(&db, &defaults)?;
                    warnings.push(format!(
                        "Не удалось прочитать сохранённые настройки ({error}). Frost вернул значения по умолчанию. Старые настройки сохранены в {}.",
                        backup.display()
                    ));
                    defaults
                }
            },
            None => Settings::defaults(output),
        };
        let entries = {
            let mut statement = db
                .prepare("SELECT hash, paused FROM queue ORDER BY position")
                .map_err(message)?;
            let rows = statement
                .query_map([], |row| {
                    Ok(Entry {
                        id: row.get(0)?,
                        paused: row.get(1)?,
                    })
                })
                .map_err(message)?;
            rows.collect::<Result<Vec<_>, _>>().map_err(message)?
        };
        Ok(Self {
            db,
            settings,
            entries,
            warnings,
        })
    }

    pub(super) fn save_settings(&mut self, settings: Settings) -> Result<(), String> {
        settings.validate()?;
        if settings.download_dir != self.settings.download_dir
            && !std::fs::symlink_metadata(&settings.download_dir)
                .is_ok_and(|m| is_regular_directory(&m))
        {
            return Err("Выберите существующий каталог загрузки.".into());
        }
        write_settings(&self.db, &settings)?;
        self.settings = settings;
        Ok(())
    }

    // Publish the new order only after all rows have committed together.
    pub fn replace(&mut self, entries: Vec<Entry>) -> Result<(), String> {
        if entries == self.entries {
            return Ok(());
        }
        let transaction = self.db.transaction().map_err(message)?;
        transaction
            .execute("DELETE FROM queue", [])
            .map_err(message)?;
        {
            let mut stmt = transaction
                .prepare("INSERT INTO queue(hash,position,paused) VALUES(?1,?2,?3)")
                .map_err(message)?;
            for (index, entry) in entries.iter().enumerate() {
                stmt.execute(params![entry.id, index as i64, entry.paused])
                    .map_err(message)?;
            }
        }
        transaction.commit().map_err(message)?;
        self.entries = entries;
        Ok(())
    }

    pub fn insert(&mut self, id: &str, paused: bool) -> Result<(), String> {
        if self.entries.iter().any(|e| e.id == id) {
            return Ok(());
        }
        let mut entries = self.entries.clone();
        entries.push(Entry {
            id: id.into(),
            paused,
        });
        self.replace(entries)
    }

    pub fn remove(&mut self, id: &str) -> Result<(), String> {
        let mut entries = self.entries.clone();
        entries.retain(|e| e.id != id);
        self.replace(entries)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_profile(name: &str) -> std::path::PathBuf {
        let nonce = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("frost-{name}-{}-{nonce}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn theme_persists_across_store_reopen() {
        let state = temp_profile("theme");
        let output = state.join("downloads");
        {
            let mut store = Store::open(&state, &output).unwrap();
            assert_eq!(store.settings.theme, "dark");
            let mut updated = store.settings.clone();
            updated.theme = "light".into();
            store.save_settings(updated).unwrap();
        }
        let reopened = Store::open(&state, &output).unwrap();
        assert_eq!(reopened.settings.theme, "light");
        drop(reopened);
        std::fs::remove_dir_all(state).unwrap();
    }

    #[test]
    fn unreadable_settings_fall_back_to_defaults_and_keep_a_copy() {
        let state = temp_profile("settings");
        let output = state.join("downloads");
        {
            let store = Store::open(&state, &output).unwrap();
            assert!(store.warnings.is_empty());
            store
                .db
                .execute(
                    "INSERT OR REPLACE INTO settings(id,value) VALUES (1,'{broken')",
                    [],
                )
                .unwrap();
        }
        let store = Store::open(&state, &output).unwrap();
        assert_eq!(store.settings.max_active_downloads, 3);
        assert_eq!(store.warnings.len(), 1);
        assert_eq!(
            std::fs::read_to_string(state.join("settings.invalid.json")).unwrap(),
            "{broken"
        );
        drop(store);
        // The defaults were persisted, so the next start is quiet.
        assert!(Store::open(&state, &output).unwrap().warnings.is_empty());
        std::fs::remove_dir_all(state).unwrap();
    }

    #[test]
    fn profile_from_a_newer_schema_is_refused_and_unversioned_is_adopted() {
        let state = temp_profile("schema");
        let output = state.join("downloads");
        let version = |state: &Path| -> i64 {
            Connection::open(state.join("frost.sqlite3"))
                .unwrap()
                .query_row("PRAGMA user_version", [], |row| row.get(0))
                .unwrap()
        };
        drop(Store::open(&state, &output).unwrap());
        assert_eq!(version(&state), SCHEMA_VERSION);
        Connection::open(state.join("frost.sqlite3"))
            .unwrap()
            .execute_batch("PRAGMA user_version = 0")
            .unwrap();
        drop(Store::open(&state, &output).unwrap());
        assert_eq!(version(&state), SCHEMA_VERSION);
        Connection::open(state.join("frost.sqlite3"))
            .unwrap()
            .execute_batch(&format!("PRAGMA user_version = {}", SCHEMA_VERSION + 1))
            .unwrap();
        assert!(Store::open(&state, &output).is_err());
        std::fs::remove_dir_all(state).unwrap();
    }

    #[test]
    fn restore_preserves_priority_pauses_and_pending_rechecks_across_restarts() {
        let state = temp_profile("restore");
        let output = state.join("downloads");
        let mut store = Store::open(&state, &output).unwrap();
        let entry = |hash: &str, paused| Entry {
            id: hash.repeat(40),
            paused,
        };
        let recheck = entry("a", false);
        let active = entry("b", false);
        let paused = entry("c", true);
        let new = entry("d", false);
        let other = entry("e", true);
        store
            .replace(vec![
                paused.clone(),
                recheck.clone(),
                entry("f", true),
                active.clone(),
            ])
            .unwrap();
        std::fs::write(state.join(format!("{}.recheck", recheck.id)), "").unwrap();
        let session = serde_json::json!({"torrents":{
            "1":{"info_hash":active.id,"is_paused":true},
            "2":{"info_hash":new.id,"is_paused":false},
            "3":{"info_hash":paused.id,"is_paused":false},
            "10":{"info_hash":other.id,"is_paused":true},
            "11":{"info_hash":new.id,"is_paused":true}
        }});
        let path = state.join("session.json");
        std::fs::write(&path, session.to_string()).unwrap();
        store.prepare_restore(&state).unwrap();
        let expected = [paused, recheck, active, new, other];
        assert_eq!(store.entries, expected);
        let saved: serde_json::Value =
            serde_json::from_slice(&std::fs::read(path).unwrap()).unwrap();
        assert!(saved["torrents"]
            .as_object()
            .unwrap()
            .values()
            .all(|t| t["is_paused"] == true));
        drop(store);
        let mut reopened = Store::open(&state, &output).unwrap();
        reopened.prepare_restore(&state).unwrap();
        assert_eq!(reopened.entries, expected);
        drop(reopened);
        std::fs::remove_dir_all(state).unwrap();
    }

    #[test]
    fn unreadable_engine_session_only_costs_the_legacy_pause_flags() {
        let state = temp_profile("session");
        let output = state.join("downloads");
        let mut store = Store::open(&state, &output).unwrap();
        store.insert("a".repeat(40).as_str(), true).unwrap();
        for broken in [
            "not json",
            r#"{"torrents":[]}"#,
            r#"{"torrents":{"0":{"info_hash":"zz","is_paused":false}}}"#,
        ] {
            std::fs::write(state.join("session.json"), broken).unwrap();
            store.warnings.clear();
            store.prepare_restore(&state).unwrap();
            assert_eq!(store.warnings.len(), 1, "{broken}");
            assert_eq!(
                store.entries,
                [Entry {
                    id: "a".repeat(40),
                    paused: true
                }]
            );
            assert_eq!(
                std::fs::read_to_string(state.join("session.json")).unwrap(),
                broken
            );
        }
        drop(store);
        std::fs::remove_dir_all(state).unwrap();
    }
}
