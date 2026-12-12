use super::{message, valid_component, Preview, TorrentFile};
use librqbit::{torrent_from_bytes, ByteBuf, TorrentMetaV1Info};
use std::{collections::HashSet, path::PathBuf};
use tokio::{fs, io::AsyncReadExt};

pub(super) const MAX_METADATA: u64 = 16 * 1024 * 1024;
pub(super) async fn read_source(path: PathBuf) -> Result<Vec<u8>, String> {
    if !path.is_absolute() || !path.extension().and_then(|ext| ext.to_str())
        .is_some_and(|ext| ext.eq_ignore_ascii_case("torrent"))
    {
        return Err("Выберите локальный файл .torrent.".into());
    }

    let file = fs::File::open(path).await.map_err(message)?;
    if !file.metadata().await.map_err(message)?.is_file() {
        return Err("Источник должен быть обычным файлом.".into());
    }
    let mut bytes = Vec::new();
    file.take(MAX_METADATA + 1).read_to_end(&mut bytes).await.map_err(message)?;
    if bytes.len() as u64 > MAX_METADATA {
        return Err("Файл .torrent превышает 16 МиБ.".into());
    }
    Ok(bytes)
}

pub(super) fn inspect_bytes(bytes: &[u8]) -> Result<Preview, String> {
    let metainfo = torrent_from_bytes(bytes)
        .map_err(|error| format!("Не удалось прочитать .torrent. {error}"))?;
    let id = metainfo.info_hash.as_string();
    let name = metainfo.info.data.name.as_ref()
        .and_then(|name| std::str::from_utf8(name.as_ref()).ok())
        .filter(|name| !name.is_empty())
        .unwrap_or(&id)
        .to_owned();
    let files = validated_files(metainfo.info.data)?;
    Ok(Preview { id, name, files })
}

pub(super) fn selected_indices(files: &[TorrentFile], selection: Option<Vec<usize>>) -> Result<Vec<usize>, String> {
    let available: HashSet<_> = files.iter().map(|file| file.index).collect();
    let mut selection = selection.unwrap_or_else(|| files.iter().map(|file| file.index).collect());
    if selection.is_empty() {
        return Err("Выберите хотя бы один файл.".into());
    }
    if selection.iter().any(|index| !available.contains(index)) {
        return Err("Выбор содержит файл, которого нет в торренте.".into());
    }
    selection.sort_unstable();
    selection.dedup();
    Ok(selection)
}

fn validated_files(info: TorrentMetaV1Info<ByteBuf<'_>>) -> Result<Vec<TorrentFile>, String> {
    let info = info.validate().map_err(message)?;
    let mut files = HashSet::new();
    let mut folders = HashSet::new();
    let mut preview = Vec::new();
    for (index, entry) in info.iter_file_details().enumerate() {
        let parts = entry.filename.iter_components_bytes()
            .map(std::str::from_utf8).collect::<Result<Vec<_>, _>>().map_err(message)?;
        if entry.attrs().symlink || entry.symlink_path.is_some()
            || parts.is_empty() || parts.iter().any(|part| !valid_component(part))
        {
            return Err("Торрент содержит недопустимый путь.".into());
        }
        let relative_path = parts.join("/");
        let path = relative_path.to_uppercase();
        if folders.contains(&path) || !files.insert(path.clone()) {
            return Err("Торрент содержит конфликтующие пути.".into());
        }
        for (offset, _) in path.match_indices('/') {
            let folder = &path[..offset];
            if files.contains(folder) {
                return Err("Торрент содержит конфликтующие пути.".into());
            }
            folders.insert(folder.to_owned());
        }
        if !entry.attrs().padding {
            preview.push(TorrentFile { index, path: relative_path, size_bytes: entry.len, downloaded_bytes: 0, selected: true });
        }
    }
    if preview.is_empty() { return Err("Торрент не содержит файлов.".into()); }
    Ok(preview)
}
