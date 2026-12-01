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

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub download_dir: PathBuf,
    pub language: String,
    pub opacity: f64,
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
            autostart: false,
            notifications: true,
            max_active_downloads: 3,
            download_limit_bps: 0,
            upload_limit_bps: 0,
        }
    }

    fn validate(&self) -> Result<(), String> {
        if self.max_active_downloads == 0 {
            return Err("Укажите хотя бы одну активную загрузку.".into());
        }
        if !matches!(self.language.as_str(), "ru" | "en") || !(0.0..=1.0).contains(&self.opacity) {
            return Err("Некорректные настройки интерфейса.".into());
        }
        if !self.download_dir.is_absolute()
            || self
                .download_dir
                .components()
                .any(|c| c == std::path::Component::ParentDir)
        {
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

pub(super) struct Store {
    db: Connection,
    pub settings: Settings,
    pub entries: Vec<Entry>,
}

impl Store {
    pub fn open(state: &Path, output: &Path) -> Result<Self, String> {
        let db = Connection::open(state.join("frost.sqlite3")).map_err(message)?;
        db.execute_batch("CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id=1), value TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS queue (hash TEXT PRIMARY KEY, position INTEGER NOT NULL UNIQUE, paused INTEGER NOT NULL);").map_err(message)?;
        let saved: Option<String> = db
            .query_row("SELECT value FROM settings WHERE id=1", [], |row| {
                row.get(0)
            })
            .optional()
            .map_err(message)?;
        let settings = match saved {
            Some(value) => serde_json::from_str::<Settings>(&value).map_err(message)?,
            None => Settings::defaults(output),
        };
        settings.validate()?;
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
    pub fn prepare_restore(&mut self, state: &Path) -> Result<(), String> {
        let file = state.join("session.json");
        let bytes = match std::fs::read(&file) {
            Ok(bytes) => bytes,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(()),
            Err(e) => return Err(message(e)),
        };
        let mut saved: serde_json::Value = serde_json::from_slice(&bytes).map_err(message)?;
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
    pub(super) fn settings(&self) -> Settings {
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
                torrent.queue_position = position;
                if torrent.status == "paused" && !paused && in_queue(torrent) {
                    torrent.status = "queued";
                }
            }
        }
        torrents.sort_by_key(|t| (!in_queue(t), t.queue_position));
        for (position, torrent) in torrents.iter_mut().enumerate() {
            torrent.queue_position = position;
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
        let mut slots = cap;
        let mut pause = Vec::new();
        let mut resume = Vec::new();
        for entry in entries {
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

    pub(super) async fn save_locked(&self, settings: Settings) -> Result<(), String> {
        let limits = settings.limits()?;
        let previous = self.settings();
        self.store.lock().unwrap().save_settings(settings.clone())?;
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
pub fn get_settings(library: State<'_, Library>) -> Settings {
    library.settings()
}

#[tauri::command]
pub async fn save_settings(library: State<'_, Library>, settings: Settings) -> Result<(), String> {
    let _guard = library.mutations.lock().await;
    library.save_locked(settings).await
}

#[tauri::command]
pub async fn set_speed_limits(
    library: State<'_, Library>,
    download_limit_bps: u32,
    upload_limit_bps: u32,
) -> Result<(), String> {
    let _guard = library.mutations.lock().await;
    let mut settings = library.settings();
    settings.download_limit_bps = download_limit_bps;
    settings.upload_limit_bps = upload_limit_bps;
    library.save_locked(settings).await
}

fn in_queue(t: &Torrent) -> bool {
    match t.status {
        "checking" | "downloading" | "queued" => true,
        "paused" => t.downloaded_bytes < t.total_bytes,
        _ => false,
    }
}

fn reorder(
    entries: &[Entry],
    members: &[String],
    id: &str,
    position: usize,
) -> Result<Vec<Entry>, String> {
    let from = members
        .iter()
        .position(|member| member == id)
        .ok_or("Торрент не находится в очереди.")?;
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
    library: State<'_, Library>,
    id: String,
    position: usize,
) -> Result<(), String> {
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
        let next = reorder(&store.entries, &members, &id, position)?;
        store.replace(next)?;
    }
    library.schedule_locked().await
}

#[cfg(test)]
mod tests {
    use super::*;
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
        let next = reorder(&entries, &members, "c", 0).unwrap();
        assert_eq!(
            next.iter().map(|e| e.id.as_str()).collect::<Vec<_>>(),
            ["c", "a", "done", "b"]
        );
        assert!(next[3].paused);
        assert!(reorder(&entries, &members, "done", 0).is_err());
        assert!(reorder(&entries, &members, "a", 3).is_err());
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
    }
}
