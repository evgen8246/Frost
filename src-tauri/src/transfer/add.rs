use super::{inspect_bytes, message, parse_id, paths::reserve_output, selected_indices, Library, Torrent};
use librqbit::{AddTorrent, AddTorrentOptions, AddTorrentResponse};
use std::{io, net::SocketAddr, path::{Path, PathBuf}};
use tauri::{AppHandle, Manager};
use tokio::fs;

pub(super) async fn commit_add(
    app: AppHandle,
    bytes: Vec<u8>,
    download_dir: Option<PathBuf>,
    selected_files: Option<Vec<usize>>,
    expected_id: Option<String>,
    initial_peers: Option<Vec<SocketAddr>>,
) -> Result<Torrent, String> {
    // Once submitted, the mutation must finish even if its IPC caller goes away.
    tauri::async_runtime::spawn(async move {
        let library = app.state::<Library>();
        add_bytes(&library, bytes, download_dir, selected_files, expected_id, initial_peers).await
    }).await.map_err(message)?
}

fn write_add_marker(path: &Path) -> io::Result<()> {
    let file = std::fs::File::create_new(path)?;
    let result = file.sync_all();
    drop(file);
    if result.is_err() {
        let _ = std::fs::remove_file(path);
    }
    result
}

async fn reserve_destination(library: &Library, root: &Path, name: &str, id: &str) -> io::Result<PathBuf> {
    // Create the default destination only when a torrent uses it.
    if root == library.default_output {
        fs::create_dir_all(root).await?;
    }
    reserve_output(root, name, id).await
}

pub(super) async fn add_bytes(
    library: &Library,
    bytes: Vec<u8>,
    download_dir: Option<PathBuf>,
    selected_files: Option<Vec<usize>>,
    expected_id: Option<String>,
    initial_peers: Option<Vec<SocketAddr>>,
) -> Result<Torrent, String> {
    let preview = inspect_bytes(&bytes)?;
    if expected_id.as_ref().is_some_and(|id| *id != preview.id) {
        return Err("Торрент изменился. Откройте его снова.".into());
    }
    let hash = parse_id(&preview.id)?;
    let only_files = selected_indices(&preview.files, selected_files)?;
    if only_files.is_empty() {
        return Err("Выберите хотя бы один файл.".into());
    }
    let root = download_dir.unwrap_or_else(|| library.settings().download_dir);
    let _guard = library.begin_mutation().await?;
    if library.session.get(hash.into()).is_some()
        || library.state.join(format!("{}.recheck", preview.id)).try_exists().map_err(message)? {
        return Err("Этот торрент уже есть в библиотеке.".into());
    }
    let journal = library.state.join(format!("{}.adding", preview.id));
    write_add_marker(&journal).map_err(message)?;
    let dir = match reserve_destination(library, &root, &preview.name, &preview.id).await {
        Ok(dir) => dir,
        Err(error) => {
            let _ = std::fs::remove_file(&journal);
            return Err(message(error));
        }
    };
    let Some(output_folder) = dir.to_str() else {
        let _ = fs::remove_dir(&dir).await;
        let _ = std::fs::remove_file(&journal);
        return Err("Не удалось прочитать путь к папке загрузки.".into());
    };
    if let Err(error) = library.store.lock().unwrap().insert(&preview.id, false) {
        let _ = std::fs::remove_file(&journal);
        let _ = std::fs::remove_dir(&dir);
        return Err(error);
    }
    #[cfg(test)]
    super::tests::check_add_checkpoint(library, "queue");
    let result = library.session.add_torrent(AddTorrent::from_bytes(bytes), Some(AddTorrentOptions {
        paused: true,
        output_folder: Some(output_folder.to_owned()),
        only_files: Some(only_files),
        initial_peers,
        ..Default::default()
    })).await;
    let error = match result {
        Ok(AddTorrentResponse::Added(_, handle)) => {
            #[cfg(test)]
            super::tests::check_add_checkpoint(library, "session");
            let _ = std::fs::remove_file(&journal);
            // The add is committed. The periodic queue tick retries scheduling and reports
            // errors independently, so a save failure there does not make the add look failed.
            let _ = library.schedule_locked().await;
            let mut rows = library.collect_rows();
            drop(_guard);
            library.snapshot_requested.notify_one();
            Library::order_rows(&mut rows);
            let id = handle.info_hash().as_string();
            return rows.into_iter().find(|row| row.id == id)
                .ok_or_else(|| "Торрент отсутствует в библиотеке.".into());
        }
        Ok(_) => "Движок не добавил торрент.".into(),
        Err(error) => format!("Не удалось добавить торрент. {error:#}"),
    };
    // The engine can return an error after persisting the handle.
    if library.session.get(hash.into()).is_some() {
        library.session.delete(hash.into(), false).await
            .map_err(|rollback| format!("{error} Не удалось отменить добавление в сессию. {rollback:#}"))?;
    }
    let queue = library.store.lock().unwrap().remove(&preview.id);
    if queue.is_ok() {
        let _ = std::fs::remove_file(&journal);
    }
    let directory = fs::remove_dir(&dir).await;
    let mut error = error;
    if let Err(rollback) = queue {
        error.push_str(&format!(" Не удалось обновить очередь. {rollback}"));
    }
    if let Err(rollback) = directory {
        if rollback.kind() != std::io::ErrorKind::NotFound {
            error.push_str(&format!(" Не удалось убрать папку {}. {rollback}", dir.display()));
        }
    }
    Err(error)
}
