use super::{is_regular_directory, message, parse_id, Library, Torrent};
use librqbit::{limits::LimitsConfig, TorrentStatsState};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    num::NonZeroU32,
    path::{Path, PathBuf},
};
use tauri::State;

fn default_theme() -> String {
    "dark".into()
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub download_dir: PathBuf,
    pub language: String,
    pub opacity: f64,
    #[serde(default = "default_theme")]
    pub theme: String,
    pub autostart: bool,
    pub notifications: bool,
    pub max_active_downloads: u32,
    pub download_limit_bps: u32,
    pub upload_limit_bps: u32,
}

impl Settings {
    fn defaults(root: &Path) -> Self {
        Self {
            download_dir: root.into(),
            language: "ru".into(),
            opacity: 1.0,
            theme: default_theme(),
            autostart: false,
            notifications: true,
            max_active_downloads: 3,
            download_limit_bps: 0,
            upload_limit_bps: 0,
        }
    }

    /// Reads settings saved by this or an older Frost. Fields that are missing (added in a
    /// later release) take their default value; unknown fields (written by a newer release)
    /// are ignored. The result is validated.
    fn from_saved(saved: &str, root: &Path) -> Result<Self, String> {
        let mut merged = serde_json::to_value(Self::defaults(root)).map_err(message)?;
        let saved: serde_json::Value = serde_json::from_str(saved).map_err(message)?;
        let (Some(base), Some(saved)) = (merged.as_object_mut(), saved.as_object()) else {
            return Err("Сохранённые настройки имеют неизвестный формат.".into());
        };
        for (key, value) in saved {
            if base.contains_key(key) {
                base.insert(key.clone(), value.clone());
            }
        }
        let settings: Self = serde_json::from_value(merged).map_err(message)?;
        settings.validate()?;
        Ok(settings)
    }

    fn validate(&self) -> Result<(), String> {
        if self.max_active_downloads == 0 {
            return Err("Укажите хотя бы одну активную загрузку.".into());
        }
        if !matches!(self.language.as_str(), "ru" | "en")
            || !matches!(self.theme.as_str(), "dark" | "light")
            || !(0.0..=1.0).contains(&self.opacity)
        {
            return Err("Некорректные настройки интерфейса.".into());
        }
        if !super::is_local_disk_path(&self.download_dir) {
            return Err("Укажите абсолютный путь к папке загрузки.".into());
        }
        self.limits()?;
        Ok(())
    }

    pub(super) fn limits(&self) -> Result<LimitsConfig, String> {
        // rqbit requests a whole peer block from a bucket with one second of burst capacity.
        if [self.download_limit_bps, self.upload_limit_bps]
            .iter()
            .any(|&v| v != 0 && v < 16384)
        {
            return Err("Лимит должен быть нулём или не менее 16 КиБ/с.".into());
        }
        Ok(LimitsConfig {
            download_bps: NonZeroU32::new(self.download_limit_bps),
            upload_bps: NonZeroU32::new(self.upload_limit_bps),
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub(super) struct Entry {
    pub id: String,
    pub paused: bool,
}

/// Bump together with a migration step in `migrate`.
const SCHEMA_VERSION: i64 = 1;

pub(super) struct Store {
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
                    let json = serde_json::to_string(&defaults).map_err(message)?;
                    db.execute(
                        "INSERT OR REPLACE INTO settings(id,value) VALUES (1,?1)",
                        [json],
                    )
                    .map_err(message)?;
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

    fn save_settings(&mut self, settings: Settings) -> Result<(), String> {
        settings.validate()?;
        if settings.download_dir != self.settings.download_dir
            && !std::fs::symlink_metadata(&settings.download_dir)
                .is_ok_and(|m| is_regular_directory(&m))
        {
            return Err("Выберите существующий каталог загрузки.".into());
        }
        let json = serde_json::to_string(&settings).map_err(message)?;
        self.db
            .execute(
                "INSERT OR REPLACE INTO settings(id,value) VALUES (1,?1)",
                [json],
            )
            .map_err(message)?;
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
        let mut entries: Vec<_> = self
            .entries
            .iter()
            .filter(|entry| {
                legacy.iter().any(|(_, saved)| saved.id == entry.id)
                    || state.join(format!("{}.recheck", entry.id)).exists()
            })
            .cloned()
            .collect();
        for (_, entry) in legacy {
            if !entries.iter().any(|e| e.id == entry.id) {
                entries.push(entry);
            }
        }
        self.replace(entries)?;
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

impl Library {
    pub(crate) fn settings(&self) -> Settings {
        self.store.lock().unwrap().settings.clone()
    }

    pub(super) fn queue_snapshot(&self, torrents: &mut [Torrent]) {
        let store = self.store.lock().unwrap();
        let index: HashMap<_, _> = store
            .entries
            .iter()
            .enumerate()
            .map(|(i, e)| (e.id.as_str(), (i, e.paused)))
            .collect();
        for torrent in torrents.iter_mut() {
            if let Some(&(position, paused)) = index.get(torrent.id.as_str()) {
                torrent.sort_key = position;
                if torrent.status == "paused" && !paused && in_queue(torrent) {
                    torrent.status = "queued";
                }
            }
        }
        torrents.sort_by_key(|t| (!in_queue(t), t.sort_key));
        // Number only the queue members, so the value is a valid argument for `move_torrent`.
        let mut next = 0;
        for torrent in torrents.iter_mut() {
            torrent.queue_position = in_queue(torrent).then(|| {
                next += 1;
                next - 1
            });
        }
    }

    pub(super) async fn schedule_locked(&self) -> Result<(), String> {
        let (entries, cap) = {
            let store = self.store.lock().unwrap();
            (store.entries.clone(), store.settings.max_active_downloads)
        };
        let handles: HashMap<_, _> = self.session.with_torrents(|torrents| {
            torrents
                .map(|(_, handle)| (handle.info_hash().as_string(), handle.clone()))
                .collect()
        });
        let rechecking = self.rechecking.lock().unwrap().clone();
        let mut slots = cap;
        let mut pause = Vec::new();
        let mut resume = Vec::new();
        for entry in entries {
            // A torrent being rescanned is switched on by the recheck itself when it is done.
            if rechecking.contains(&entry.id) {
                continue;
            }
            let Some(handle) = handles.get(&entry.id) else {
                continue;
            };
            let stats = handle.stats();
            if matches!(stats.state, TorrentStatsState::Error) {
                continue;
            }
            let run = !entry.paused && (stats.finished || slots > 0);
            if run && !stats.finished {
                slots -= 1;
            }
            match (run, stats.state) {
                (false, TorrentStatsState::Live) => pause.push(handle),
                (true, TorrentStatsState::Paused) => resume.push(handle),
                _ => {}
            }
        }
        // Demote before promoting so changing priority cannot temporarily exceed the limit.
        for handle in pause {
            self.session.pause(handle).await.map_err(message)?;
        }
        for handle in resume {
            self.session.unpause(handle).await.map_err(message)?;
        }
        Ok(())
    }

    pub async fn tick_queue(&self) -> Result<(), String> {
        let Ok(_guard) = self.mutations.try_lock() else {
            return Ok(());
        };
        self.schedule_locked().await
    }

    pub(super) async fn set_paused(&self, id: Option<&str>, pause: bool) -> Result<(), String> {
        let _guard = self.mutations.lock().await;
        let target = id.map(parse_id).transpose()?.map(|hash| hash.as_string());
        {
            let mut store = self.store.lock().unwrap();
            let mut entries = store.entries.clone();
            if target
                .as_ref()
                .is_some_and(|id| !entries.iter().any(|e| &e.id == id))
            {
                return Err("Торрент не найден.".into());
            }
            for entry in &mut entries {
                if target.as_ref().is_none_or(|id| *id == entry.id) {
                    entry.paused = pause;
                }
            }
            store.replace(entries)?;
        }
        self.schedule_locked().await
    }

    pub(super) async fn save_locked(&self, settings: Settings, sync_autostart: bool) -> Result<(), String> {
        let limits = settings.limits()?;
        let previous = self.settings();
        let persist = || self.store.lock().unwrap().save_settings(settings.clone());
        if sync_autostart {
            crate::autostart::save(settings.autostart, persist)?;
        } else {
            persist()?;
        }
        if previous.download_limit_bps != settings.download_limit_bps {
            self.session
                .ratelimits
                .set_download_bps(limits.download_bps);
        }
        if previous.upload_limit_bps != settings.upload_limit_bps {
            self.session.ratelimits.set_upload_bps(limits.upload_bps);
        }
        self.schedule_locked().await
    }
}

#[tauri::command]
pub fn get_settings(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
) -> Result<Settings, String> {
    crate::desktop::require_window(&window, &["main", "tray"])?;
    let mut settings = library.settings();
    settings.autostart = crate::autostart::enabled()?;
    Ok(settings)
}

#[tauri::command]
pub async fn save_settings(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    settings: Settings,
) -> Result<(), String> {
    crate::desktop::require_window(&window, &["main"])?;
    let _guard = library.mutations.lock().await;
    library.save_locked(settings, true).await
}

#[tauri::command]
pub async fn set_speed_limits(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    download_limit_bps: u32,
    upload_limit_bps: u32,
) -> Result<(), String> {
    crate::desktop::require_window(&window, &["main"])?;
    let _guard = library.mutations.lock().await;
    let mut settings = library.settings();
    settings.download_limit_bps = download_limit_bps;
    settings.upload_limit_bps = upload_limit_bps;
    library.save_locked(settings, false).await
}

#[tauri::command]
pub async fn set_theme(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    theme: String,
) -> Result<(), String> {
    crate::desktop::require_window(&window, &["main"])?;
    let _guard = library.mutations.lock().await;
    let mut settings = library.settings();
    settings.theme = theme;
    library.save_locked(settings, false).await
}

fn in_queue(t: &Torrent) -> bool {
    match t.status {
        "checking" | "downloading" | "queued" => true,
        "paused" => t.downloaded_bytes < t.total_bytes,
        _ => false,
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum QueueDirection {
    Up,
    Down,
}

enum QueueMove {
    Position(usize),
    Adjacent(QueueDirection),
}

fn reorder(
    entries: &[Entry],
    members: &[String],
    id: &str,
    movement: QueueMove,
) -> Result<Vec<Entry>, String> {
    let from = members
        .iter()
        .position(|member| member == id)
        .ok_or("Торрент не находится в очереди.")?;
    let position = match movement {
        QueueMove::Position(position) => position,
        QueueMove::Adjacent(QueueDirection::Up) => from.saturating_sub(1),
        QueueMove::Adjacent(QueueDirection::Down) => (from + 1).min(members.len() - 1),
    };
    let target = members
        .get(position)
        .ok_or("Позиция находится вне очереди.")?;
    let mut next = entries.to_vec();
    if from != position {
        let index = next
            .iter()
            .position(|entry| entry.id == id)
            .ok_or("Торрент не найден.")?;
        let item = next.remove(index);
        let destination = next
            .iter()
            .position(|entry| &entry.id == target)
            .ok_or("Очередь изменилась.")?;
        next.insert(destination + usize::from(from < position), item);
    }
    Ok(next)
}

#[tauri::command]
pub async fn move_torrent(
    window: tauri::WebviewWindow,
    library: State<'_, Library>,
    id: String,
    position: Option<usize>,
    direction: Option<QueueDirection>,
) -> Result<(), String> {
    crate::desktop::require_window(&window, &["main"])?;
    let movement = match (position, direction) {
        (Some(position), None) => QueueMove::Position(position),
        (None, Some(direction)) => QueueMove::Adjacent(direction),
        _ => return Err("Укажите позицию или направление перемещения.".into()),
    };
    let id = parse_id(&id)?.as_string();
    let _guard = library.mutations.lock().await;
    let members = library
        .rows()
        .into_iter()
        .filter(in_queue)
        .map(|t| t.id)
        .collect::<Vec<_>>();
    {
        let mut store = library.store.lock().unwrap();
        let next = reorder(&store.entries, &members, &id, movement)?;
        store.replace(next)?;
    }
    library.schedule_locked().await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn moving_down_uses_the_current_neighbor_after_a_torrent_finishes() {
        let entries: Vec<_> = ["finished", "b", "c", "d", "e"]
            .into_iter()
            .map(|id| Entry { id: id.into(), paused: false })
            .collect();
        let members = ["b", "c", "d", "e"].map(String::from);
        let moved = reorder(&entries, &members, "c", QueueMove::Adjacent(QueueDirection::Down))
            .unwrap();
        assert_eq!(
            moved.iter().map(|entry| entry.id.as_str()).collect::<Vec<_>>(),
            ["finished", "b", "d", "c", "e"],
        );
        let edge = reorder(&entries, &members, "b", QueueMove::Adjacent(QueueDirection::Up))
            .unwrap();
        assert_eq!(edge, entries);
    }
    #[test]
    fn reorder_uses_only_unfinished_positions() {
        let entries: Vec<_> = ["a", "done", "b", "c"]
            .into_iter()
            .map(|id| Entry {
                id: id.into(),
                paused: id == "b",
            })
            .collect();
        let members = vec!["a".into(), "b".into(), "c".into()];
        let next = reorder(&entries, &members, "c", QueueMove::Position(0)).unwrap();
        assert_eq!(
            next.iter().map(|e| e.id.as_str()).collect::<Vec<_>>(),
            ["c", "a", "done", "b"]
        );
        assert!(next[3].paused);
        assert!(reorder(&entries, &members, "done", QueueMove::Position(0)).is_err());
        assert!(reorder(&entries, &members, "a", QueueMove::Position(3)).is_err());
    }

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
    fn saved_settings_tolerate_added_and_unknown_fields() {
        let root = std::env::temp_dir();
        let root = root.as_path();
        // A profile written before `notifications`, `theme` and the speed limits existed,
        // plus a field from a future release.
        let old = serde_json::json!({
            "downloadDir": root, "language": "en", "opacity": 0.5, "autostart": true,
            "maxActiveDownloads": 2, "futureFlag": true,
        })
        .to_string();
        let settings = Settings::from_saved(&old, root).unwrap();
        assert_eq!(settings.download_dir, root);
        assert_eq!(settings.language, "en");
        assert_eq!(settings.theme, "dark");
        assert_eq!(settings.max_active_downloads, 2);
        assert!(settings.notifications);
        assert_eq!(settings.download_limit_bps, 0);
        assert!(Settings::from_saved("[]", root).is_err());
        assert!(Settings::from_saved(r#"{"maxActiveDownloads":0}"#, root).is_err());
        assert!(Settings::from_saved(r#"{"language":5}"#, root).is_err());
        assert!(Settings::from_saved(r#"{"theme":"neon"}"#, root).is_err());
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
                .execute("INSERT OR REPLACE INTO settings(id,value) VALUES (1,'{broken')", [])
                .unwrap();
        }
        let store = Store::open(&state, &output).unwrap();
        assert_eq!(store.settings.max_active_downloads, 3);
        assert_eq!(store.warnings.len(), 1);
        assert_eq!(std::fs::read_to_string(state.join("settings.invalid.json")).unwrap(), "{broken");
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
    fn unreadable_engine_session_only_costs_the_legacy_pause_flags() {
        let state = temp_profile("session");
        let output = state.join("downloads");
        let mut store = Store::open(&state, &output).unwrap();
        store.insert("a".repeat(40).as_str(), true).unwrap();
        for broken in ["not json", r#"{"torrents":[]}"#, r#"{"torrents":{"0":{"info_hash":"zz","is_paused":false}}}"#] {
            std::fs::write(state.join("session.json"), broken).unwrap();
            store.warnings.clear();
            store.prepare_restore(&state).unwrap();
            assert_eq!(store.warnings.len(), 1, "{broken}");
            assert_eq!(store.entries, [Entry { id: "a".repeat(40), paused: true }]);
            assert_eq!(std::fs::read_to_string(state.join("session.json")).unwrap(), broken);
        }
        drop(store);
        std::fs::remove_dir_all(state).unwrap();
    }

    fn row(id: &str, status: &'static str, downloaded: u64) -> Torrent {
        Torrent {
            id: id.into(), name: id.into(), status, total_bytes: 100, downloaded_bytes: downloaded,
            uploaded_bytes: 0, download_bps: 0, upload_bps: 0, peers: None, seeds: None,
            eta_seconds: None, ratio: None, queue_position: None, sort_key: 0, error: None,
        }
    }

    #[test]
    fn only_queue_members_get_a_position_and_it_matches_move_torrent() {
        let root = std::env::temp_dir().join(format!(
            "frost-queue-rows-{}",
            std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()
        ));
        tauri::async_runtime::block_on(async {
            let library = Library::new(root.join("downloads"), root.join("state")).await.unwrap();
            for (id, paused) in [("a", false), ("done", false), ("b", true), ("c", false), ("bad", false)] {
                library.store.lock().unwrap().insert(id, paused).unwrap();
            }
            let mut rows = vec![
                row("done", "seeding", 100),
                row("c", "downloading", 10),
                row("bad", "error", 0),
                row("b", "paused", 20),
                row("a", "downloading", 30),
            ];
            library.queue_snapshot(&mut rows);
            let seen: Vec<_> = rows.iter().map(|t| (t.id.as_str(), t.queue_position)).collect();
            assert_eq!(
                seen,
                [("a", Some(0)), ("b", Some(1)), ("c", Some(2)), ("done", None), ("bad", None)]
            );
            // The positions are exactly the ones `reorder` takes.
            let members: Vec<_> = rows.iter().filter(|t| in_queue(t)).map(|t| t.id.clone()).collect();
            assert!(reorder(&library.store.lock().unwrap().entries, &members, "c", QueueMove::Position(0)).is_ok());
            assert!(reorder(&library.store.lock().unwrap().entries, &members, "done", QueueMove::Position(0)).is_err());
            assert!(reorder(&library.store.lock().unwrap().entries, &members, "c", QueueMove::Position(3)).is_err());
        });
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn quotas_match_engine_capacity_and_zero_disables_the_limit() {
        let mut settings = Settings::defaults(Path::new(r"C:\Downloads"));
        assert_eq!(settings.limits().unwrap().download_bps, None);
        settings.download_limit_bps = 16383;
        assert!(settings.limits().is_err());
        settings.download_limit_bps = 16384;
        settings.upload_limit_bps = u32::MAX;
        assert_eq!(
            settings.limits().unwrap().upload_bps.unwrap().get(),
            u32::MAX
        );
        settings.max_active_downloads = 0;
        assert!(settings.validate().is_err());

        #[cfg(windows)]
        {
            let mut unc_settings = Settings::defaults(Path::new(r"\\attacker\share\downloads"));
            assert!(unc_settings.validate().is_err());
            unc_settings.download_dir = std::path::PathBuf::from(r"\\.\pipe\downloads");
            assert!(unc_settings.validate().is_err());
        }
    }
}
