mod pause;
mod restore;
mod scheduler;
mod settings;
mod slots;
mod store;

pub(super) use restore::RestorePlan;
pub use settings::Settings;
pub(super) use store::Store;

use super::{parse_id, Library, Torrent};
use serde::Deserialize;
use tauri::State;

#[derive(Clone, Debug, PartialEq)]
pub(super) struct Entry {
    pub id: String,
    pub paused: bool,
}

impl Library {
    pub(crate) fn settings(&self) -> Settings {
        self.store.lock().unwrap().settings.clone()
    }

    pub(super) async fn save_locked(
        &self,
        settings: Settings,
        sync_autostart: bool,
    ) -> Result<(), String> {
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
        if previous.max_active_downloads != settings.max_active_downloads {
            self.schedule_locked().await?;
        }
        Ok(())
    }
}

#[tauri::command]
pub fn get_settings(library: State<'_, Library>) -> Result<Settings, String> {
    let mut settings = library.settings();
    settings.autostart = crate::autostart::enabled()?;
    Ok(settings)
}

#[tauri::command]
pub async fn save_settings(library: State<'_, Library>, settings: Settings) -> Result<(), String> {
    let _guard = library.begin_mutation().await?;
    let result = library.save_locked(settings, true).await;
    drop(_guard);
    library.snapshot_requested.notify_one();
    result
}

#[tauri::command]
pub async fn set_speed_limits(
    library: State<'_, Library>,
    download_limit_bps: u32,
    upload_limit_bps: u32,
) -> Result<(), String> {
    let _guard = library.begin_mutation().await?;
    let mut settings = library.settings();
    settings.download_limit_bps = download_limit_bps;
    settings.upload_limit_bps = upload_limit_bps;
    library.save_locked(settings, false).await
}

#[tauri::command]
pub async fn set_theme(library: State<'_, Library>, theme: String) -> Result<(), String> {
    let _guard = library.begin_mutation().await?;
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
    library: State<'_, Library>,
    id: String,
    position: Option<usize>,
    direction: Option<QueueDirection>,
) -> Result<(), String> {
    let movement = match (position, direction) {
        (Some(position), None) => QueueMove::Position(position),
        (None, Some(direction)) => QueueMove::Adjacent(direction),
        _ => return Err("Укажите позицию или направление перемещения.".into()),
    };
    let id = parse_id(&id)?.as_string();
    #[cfg(feature = "qa-controls")]
    let start = std::time::Instant::now();
    let _guard = library.begin_mutation().await?;
    #[cfg(feature = "qa-controls")]
    let acquired = std::time::Instant::now();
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
    let result = library.schedule_locked().await;
    drop(_guard);
    library.snapshot_requested.notify_one();
    #[cfg(feature = "qa-controls")]
    super::stats::trace_latency("move", start, acquired);
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn moving_down_uses_the_current_neighbor_after_a_torrent_finishes() {
        let entries: Vec<_> = ["finished", "b", "c", "d", "e"]
            .into_iter()
            .map(|id| Entry {
                id: id.into(),
                paused: false,
            })
            .collect();
        let members = ["b", "c", "d", "e"].map(String::from);
        let moved = reorder(
            &entries,
            &members,
            "c",
            QueueMove::Adjacent(QueueDirection::Down),
        )
        .unwrap();
        assert_eq!(
            moved
                .iter()
                .map(|entry| entry.id.as_str())
                .collect::<Vec<_>>(),
            ["finished", "b", "d", "c", "e"],
        );
        let edge = reorder(
            &entries,
            &members,
            "b",
            QueueMove::Adjacent(QueueDirection::Up),
        )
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

    fn row(id: &str, status: &'static str, downloaded: u64) -> Torrent {
        Torrent {
            id: id.into(),
            name: id.into(),
            status,
            total_bytes: 100,
            downloaded_bytes: downloaded,
            uploaded_bytes: 0,
            download_bps: 0,
            upload_bps: 0,
            peers: None,
            seeds: None,
            eta_seconds: None,
            ratio: None,
            queue_position: None,
            sort_key: 0,
            error: None,
        }
    }

    #[test]
    fn only_queue_members_get_a_position_and_it_matches_move_torrent() {
        let root = std::env::temp_dir().join(format!(
            "frost-queue-rows-{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        tauri::async_runtime::block_on(async {
            let library = Library::new(root.join("downloads"), root.join("state"))
                .await
                .unwrap();
            for (id, paused) in [
                ("a", false),
                ("done", false),
                ("b", true),
                ("c", false),
                ("bad", false),
            ] {
                library.store.lock().unwrap().insert(id, paused).unwrap();
            }
            let mut rows = vec![
                row("done", "seeding", 100),
                row("c", "downloading", 10),
                row("bad", "error", 0),
                row("b", "paused", 20),
                row("a", "downloading", 30),
            ];
            library.annotate_queue(&mut rows);
            Library::order_rows(&mut rows);
            let seen: Vec<_> = rows
                .iter()
                .map(|t| (t.id.as_str(), t.queue_position))
                .collect();
            assert_eq!(
                seen,
                [
                    ("a", Some(0)),
                    ("b", Some(1)),
                    ("c", Some(2)),
                    ("done", None),
                    ("bad", None)
                ]
            );
            // The positions are exactly the ones `reorder` takes.
            let members: Vec<_> = rows
                .iter()
                .filter(|t| in_queue(t))
                .map(|t| t.id.clone())
                .collect();
            assert!(reorder(
                &library.store.lock().unwrap().entries,
                &members,
                "c",
                QueueMove::Position(0)
            )
            .is_ok());
            assert!(reorder(
                &library.store.lock().unwrap().entries,
                &members,
                "done",
                QueueMove::Position(0)
            )
            .is_err());
            assert!(reorder(
                &library.store.lock().unwrap().entries,
                &members,
                "c",
                QueueMove::Position(3)
            )
            .is_err());
        });
        let _ = std::fs::remove_dir_all(root);
    }
}
