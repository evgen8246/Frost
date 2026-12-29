use super::{Entry, Settings};
use crate::transfer::{is_regular_directory, message};
use rusqlite::{params, Connection, OptionalExtension};
use std::{
    fs::File,
    io::{self, Write},
    path::{Path, PathBuf},
};

/// Bump together with a migration step in `migrate`.
const SCHEMA_VERSION: i64 = 1;

pub(in crate::transfer) struct Store {
    db: Connection,
    // Preserve the original SQLite value until its recovery copy is durable.
    pending_backup: Option<(PathBuf, String)>,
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

fn backup_settings(state: &Path, value: &str) -> io::Result<PathBuf> {
    let mut path = state.join("settings.invalid.json");
    let mut file = match File::create_new(&path) {
        Ok(file) => file,
        Err(error)
            if error.kind() == io::ErrorKind::AlreadyExists
                && path
                    .symlink_metadata()
                    .is_ok_and(|metadata| metadata.is_file()) =>
        {
            let stamp = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map_err(io::Error::other)?
                .as_nanos();
            path = state.join(format!("settings.invalid-{stamp}.json"));
            File::create_new(&path)?
        }
        Err(error) => return Err(error),
    };
    file.write_all(value.as_bytes())?;
    file.sync_all()?;
    Ok(path)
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
        let mut pending_backup = None;
        let settings = match saved {
            Some(value) => match Settings::from_saved(&value, output) {
                Ok(settings) => settings,
                Err(error) => {
                    let defaults = Settings::defaults(output);
                    let recovery = match backup_settings(state, &value) {
                        Ok(backup) => {
                            write_settings(&db, &defaults)?;
                            format!("Старые настройки сохранены в {}.", backup.display())
                        }
                        Err(cause) => {
                            pending_backup = Some((state.to_owned(), value));
                            format!("Не удалось создать резервную копию ({cause}). Исходные настройки оставлены в базе.")
                        }
                    };
                    warnings.push(format!(
                        "Не удалось прочитать сохранённые настройки ({error}). Frost использует значения по умолчанию. {recovery}"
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
            pending_backup,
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
        if let Some((state, original)) = &self.pending_backup {
            backup_settings(state, original).map_err(|error| {
                format!("Настройки не изменены. Не удалось создать резервную копию ({error}).")
            })?;
            self.pending_backup = None;
        }
        write_settings(&self.db, &settings)?;
        self.settings = settings;
        Ok(())
    }

    pub(super) fn update_paused(&mut self, indices: &[usize], paused: bool) -> Result<(), String> {
        if indices.is_empty() {
            return Ok(());
        }
        let transaction = self.db.transaction().map_err(message)?;
        {
            let mut update = transaction
                .prepare("UPDATE queue SET paused=?1 WHERE hash=?2")
                .map_err(message)?;
            for &index in indices {
                if update.execute(params![paused, self.entries[index].id]).map_err(message)? != 1 {
                    return Err("Запись очереди не найдена.".into());
                }
            }
        }
        transaction.commit().map_err(message)?;
        for &index in indices {
            self.entries[index].paused = paused;
        }
        Ok(())
    }

    // Publish the new order only after all rows have committed together.
    pub fn replace(&mut self, entries: Vec<Entry>) -> Result<(), String> {
        self.replace_checked(entries, rusqlite::TransactionBehavior::Deferred, || Ok(()))
    }

    pub(super) fn replace_checked(
        &mut self,
        entries: Vec<Entry>,
        behavior: rusqlite::TransactionBehavior,
        validate: impl FnOnce() -> Result<(), String>,
    ) -> Result<(), String> {
        if entries == self.entries {
            return validate();
        }
        let transaction = self
            .db
            .transaction_with_behavior(behavior)
            .map_err(message)?;
        // Release changed positions before reusing them: position is UNIQUE and
        // gaps left by removals mean a vector index is not a database position.
        let mut writes = Vec::new();
        if entries.len() == self.entries.len() {
            let mut remove = transaction
                .prepare("DELETE FROM queue WHERE hash=?1 RETURNING position")
                .map_err(message)?;
            for (old, new) in self.entries.iter().zip(&entries) {
                if old != new {
                    let position: i64 = remove
                        .query_row([&old.id], |row| row.get(0))
                        .map_err(message)?;
                    writes.push((position, new));
                }
            }
        } else {
            transaction.execute("DELETE FROM queue", []).map_err(message)?;
            writes.extend((0_i64..).zip(&entries));
        }
        {
            let mut stmt = transaction
                .prepare("INSERT INTO queue(hash,position,paused) VALUES(?1,?2,?3)")
                .map_err(message)?;
            for (position, entry) in writes {
                stmt.execute(params![entry.id, position, entry.paused])
                    .map_err(message)?;
            }
        }
        validate()?;
        transaction.commit().map_err(message)?;
        self.entries = entries;
        Ok(())
    }

    pub fn insert(&mut self, id: &str, paused: bool) -> Result<(), String> {
        if self.entries.iter().any(|e| e.id == id) {
            return Ok(());
        }
        // Deletion can leave gaps. Append after the last saved position, not the row count.
        self.db
            .execute(
                "INSERT INTO queue(hash,position,paused)
                 SELECT ?1, COALESCE(MAX(position), -1) + 1, ?2 FROM queue",
                params![id, paused],
            )
            .map_err(message)?;
        self.entries.push(Entry {
            id: id.into(),
            paused,
        });
        Ok(())
    }

    pub fn remove(&mut self, id: &str) -> Result<(), String> {
        if let Some(index) = self.entries.iter().position(|entry| entry.id == id) {
            self.db
                .execute("DELETE FROM queue WHERE hash=?1", [id])
                .map_err(message)?;
            self.entries.remove(index);
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::super::restore::RestorePlan;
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
    fn reorder_writes_only_changed_rows_and_rolls_back_failed_insert() {
        let state = temp_profile("reorder");
        let output = state.join("downloads");
        let mut store = Store::open(&state, &output).unwrap();
        for id in ["a", "b", "c", "d"] {
            store.insert(id, id == "c").unwrap();
        }
        store.remove("b").unwrap();
        let original = store.entries.clone();
        let mut next = original.clone();
        next.swap(0, 1);
        store.db.execute_batch(
            "CREATE TEMP TRIGGER protect_d BEFORE DELETE ON queue WHEN OLD.hash='d'
             BEGIN SELECT RAISE(ABORT, 'unrelated row'); END;
             CREATE TEMP TRIGGER fail_insert BEFORE INSERT ON queue WHEN NEW.hash='a'
             BEGIN SELECT RAISE(ABORT, 'test'); END;"
        ).unwrap();
        assert!(store.replace(next.clone()).is_err());
        assert_eq!(store.entries, original);
        store.db.execute_batch("DROP TRIGGER fail_insert").unwrap();
        store.replace(next.clone()).unwrap();
        drop(store);
        let reopened = Store::open(&state, &output).unwrap();
        assert_eq!(reopened.entries, next);
        drop(reopened);
        std::fs::remove_dir_all(state).unwrap();
    }

    #[test]
    fn pause_batch_rolls_back_and_preserves_position_gaps() {
        let state = temp_profile("pause-batch");
        let output = state.join("downloads");
        let mut store = Store::open(&state, &output).unwrap();
        for id in ["a", "b", "c"] {
            store.insert(id, false).unwrap();
        }
        store.remove("b").unwrap();
        store.db.execute_batch(
            "CREATE TEMP TRIGGER fail_pause BEFORE UPDATE ON queue WHEN OLD.hash='c'
             BEGIN SELECT RAISE(ABORT, 'test'); END;"
        ).unwrap();
        assert!(store.update_paused(&[0, 1], true).is_err());
        assert!(store.entries.iter().all(|entry| !entry.paused));
        store.db.execute_batch("DROP TRIGGER fail_pause").unwrap();
        store.update_paused(&[1], true).unwrap();
        let position: i64 = store.db.query_row(
            "SELECT position FROM queue WHERE hash='c'", [], |row| row.get(0)
        ).unwrap();
        assert_eq!(position, 2);
        drop(store);
        let reopened = Store::open(&state, &output).unwrap();
        assert!(!reopened.entries[0].paused);
        assert!(reopened.entries[1].paused);
        drop(reopened);
        std::fs::remove_dir_all(state).unwrap();
    }

    #[test]
    fn appending_after_a_queue_deletion_preserves_order_and_pause_on_reopen() {
        let state = temp_profile("queue-append");
        let output = state.join("downloads");
        let mut store = Store::open(&state, &output).unwrap();
        store.insert("a", false).unwrap();
        store.insert("b", false).unwrap();
        store.insert("c", true).unwrap();
        store.remove("b").unwrap();
        store.insert("d", false).unwrap();
        let before = store.entries.clone();
        assert_eq!(
            before.iter().map(|entry| entry.id.as_str()).collect::<Vec<_>>(),
            ["a", "c", "d"]
        );
        assert!(before[1].paused);
        drop(store);

        let reopened = Store::open(&state, &output).unwrap();
        assert_eq!(reopened.entries, before);
        drop(reopened);
        std::fs::remove_dir_all(state).unwrap();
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
    fn backup_failure_keeps_original_until_save_can_retry() {
        let state = temp_profile("backup-failure");
        let output = state.join("downloads");
        let path = state.join("settings.invalid.json");
        std::fs::create_dir(&path).unwrap();
        Store::open(&state, &output)
            .unwrap()
            .db
            .execute("INSERT INTO settings(id,value) VALUES (1,'broken')", [])
            .unwrap();
        let mut store = Store::open(&state, &output).unwrap();
        assert!(store.warnings[0].contains("оставлены в базе"));
        let mut settings = store.settings.clone();
        settings.theme = "light".into();
        assert!(store.save_settings(settings.clone()).is_err());
        let saved: String = store
            .db
            .query_row("SELECT value FROM settings WHERE id=1", [], |row| {
                row.get(0)
            })
            .unwrap();
        assert_eq!(saved, "broken");
        assert_eq!(store.settings.theme, "dark");
        std::fs::remove_dir(&path).unwrap();
        store.save_settings(settings).unwrap();
        assert_eq!(std::fs::read_to_string(path).unwrap(), "broken");
        drop(store);
        assert_eq!(
            Store::open(&state, &output).unwrap().settings.theme,
            "light"
        );
        std::fs::remove_dir_all(state).unwrap();
    }

    #[test]
    fn repeated_recovery_preserves_previous_backups() {
        let state = temp_profile("backup-repeat");
        let first = backup_settings(&state, "one").unwrap();
        let second = backup_settings(&state, "two").unwrap();
        assert_eq!(std::fs::read_to_string(first).unwrap(), "one");
        assert_eq!(std::fs::read_to_string(second).unwrap(), "two");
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
    fn external_edit_while_waiting_for_sqlite_rolls_back_restore() {
        // Release the competing write lock from SQLite's busy handler. This
        // puts the edit inside the wait without relying on thread timings.
        thread_local! {
            static WRITER: std::cell::RefCell<Option<(Connection, PathBuf)>> = const { std::cell::RefCell::new(None) };
        }
        for paused in [true, false] {
            let state = temp_profile("restore-conflict");
            let file = state.join("session.json");
            let output = state.join("downloads");
            let mut store = Store::open(&state, &output).unwrap();
            store.insert(&"b".repeat(40), true).unwrap();
            let previous = store.entries.clone();
            let session = serde_json::json!({"torrents":{
                "1":{"info_hash":"a".repeat(40),"is_paused":paused}
            }});
            std::fs::write(&file, session.to_string()).unwrap();
            let plan = RestorePlan::read(&state).unwrap();
            let db = Connection::open(state.join("frost.sqlite3")).unwrap();
            db.execute_batch("BEGIN IMMEDIATE").unwrap();
            WRITER.with(|writer| writer.replace(Some((db, file.clone()))));
            store
                .db
                .busy_handler(Some(|_| {
                    WRITER.with(|writer| {
                        let Some((db, file)) = writer.take() else {
                            return false;
                        };
                        std::fs::write(file, r#"{"torrents":{}}"#).is_ok()
                            && db.execute_batch("ROLLBACK").is_ok()
                    })
                }))
                .unwrap();
            assert!(plan.apply(&mut store, &state).is_err());
            assert_eq!(std::fs::read_to_string(file).unwrap(), r#"{"torrents":{}}"#);
            assert!(!std::fs::read_dir(&state).unwrap().any(|entry| {
                entry
                    .unwrap()
                    .file_name()
                    .to_string_lossy()
                    .ends_with(".tmp")
            }));
            assert_eq!(store.entries, previous);
            drop(store);
            assert_eq!(Store::open(&state, &output).unwrap().entries, previous);
            std::fs::remove_dir_all(state).unwrap();
        }
    }

    #[test]
    fn preloading_never_writes_or_replaces_a_changed_session() {
        for paused in [true, false] {
            check_profile_changed_during_startup(paused);
        }
    }

    fn check_profile_changed_during_startup(paused: bool) {
        let state = temp_profile("preload");
        let file = state.join("session.json");
        let original = serde_json::json!({"torrents":{
            "1":{"info_hash":"a".repeat(40),"is_paused":paused}
        }})
        .to_string();
        std::fs::write(&file, &original).unwrap();
        let plan = RestorePlan::read(&state).unwrap();
        assert_eq!(std::fs::read_to_string(&file).unwrap(), original);
        assert!(!state.join("frost.sqlite3").exists());
        let updated = original.replace(&"a".repeat(40), &"b".repeat(40));
        std::fs::write(&file, &updated).unwrap();
        let mut store = Store::open(&state, &state.join("downloads")).unwrap();
        assert!(plan.apply(&mut store, &state).is_err());
        assert_eq!(std::fs::read_to_string(&file).unwrap(), updated);
        assert!(store.entries.is_empty());
        drop(store);
        std::fs::remove_dir_all(state).unwrap();
    }

    #[test]
    fn restore_add_journals_respects_rechecks_and_invalid_sessions() {
        let state = temp_profile("add-journals");
        let mut store = Store::open(&state, &state.join("downloads")).unwrap();
        let pending = Entry { id: "a".repeat(40), paused: true };
        let interrupted = Entry { id: "b".repeat(40), paused: false };
        store.replace(vec![pending.clone(), interrupted.clone()]).unwrap();
        let first = state.join(format!("{}.adding", pending.id));
        let second = state.join(format!("{}.adding", interrupted.id));
        let recheck = state.join(format!("{}.recheck", pending.id));
        let unrelated = state.join("notes.adding");
        for path in [&first, &second, &recheck, &unrelated] {
            std::fs::write(path, "").unwrap();
        }
        let session = state.join("session.json");
        std::fs::write(&session, "{").unwrap();
        RestorePlan::read(&state).unwrap().apply(&mut store, &state).unwrap();
        assert_eq!(store.entries, [pending.clone(), interrupted]);
        assert!(first.exists() && second.exists());

        std::fs::remove_file(session).unwrap();
        RestorePlan::read(&state).unwrap().apply(&mut store, &state).unwrap();
        assert_eq!(store.entries, [pending]);
        assert!(!first.exists() && !second.exists());
        assert!(recheck.exists() && unrelated.exists());
        drop(store);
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
        RestorePlan::read(&state)
            .unwrap()
            .apply(&mut store, &state)
            .unwrap();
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
        RestorePlan::read(&state)
            .unwrap()
            .apply(&mut reopened, &state)
            .unwrap();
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
            RestorePlan::read(&state)
                .unwrap()
                .apply(&mut store, &state)
                .unwrap();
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
