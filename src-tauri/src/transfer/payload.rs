use super::{is_regular_directory, message, valid_component, TorrentFile};
use std::{
    collections::HashMap,
    fs::{File, OpenOptions},
    io::{self, ErrorKind},
    os::windows::{
        fs::{MetadataExt, OpenOptionsExt},
        io::AsRawHandle,
    },
    path::{Path, PathBuf},
};
use windows_sys::Win32::Storage::FileSystem::{
    FileDispositionInfo, GetFileInformationByHandle, SetFileInformationByHandle,
    BY_HANDLE_FILE_INFORMATION, DELETE, FILE_ATTRIBUTE_REPARSE_POINT, FILE_DISPOSITION_INFO,
    FILE_FLAG_BACKUP_SEMANTICS, FILE_FLAG_OPEN_REPARSE_POINT, FILE_READ_ATTRIBUTES,
    FILE_SHARE_READ, FILE_SHARE_WRITE,
};

pub(super) struct Payload {
    root: PathBuf,
    // Keep each checked directory in place until all operations on its children finish.
    directories: HashMap<PathBuf, File>,
    files: Vec<File>,
}

impl Payload {
    pub(super) fn open(
        root: &Path,
        id: &str,
        files: &[TorrentFile],
        delete: bool,
    ) -> Result<Self, String> {
        let name = root
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or_default();
        let legacy_name = name == id
            || name
                .strip_prefix(id)
                .and_then(|suffix| suffix.strip_prefix('-'))
                .is_some_and(|suffix| {
                    !suffix.is_empty() && suffix.bytes().all(|byte| byte.is_ascii_digit())
                });
        let id_suffix = format!("-{id}");
        let matches_label = |base: &str| {
            base.strip_suffix(id_suffix.as_str()).is_some_and(valid_component)
        };
        let new_name = matches_label(name)
            || name.rsplit_once('-').is_some_and(|(base, suffix)| {
                !suffix.is_empty()
                    && suffix.bytes().all(|byte| byte.is_ascii_digit())
                    && matches_label(base)
            });
        if !root.is_absolute()
            || root
                .components()
                .any(|p| matches!(p, std::path::Component::ParentDir))
            || !(legacy_name || new_name)
        {
            return Err("Некорректная папка торрента.".into());
        }
        let mut payload = Self {
            root: root.to_owned(),
            directories: HashMap::new(),
            files: Vec::new(),
        };
        let ancestors: Vec<_> = root.ancestors().filter(|p| p.is_absolute()).collect();
        for dir in ancestors.into_iter().rev() {
            if !payload.lock_directory(dir, false, delete && dir == root)? {
                if delete && dir == root {
                    return Ok(payload);
                }
                return Err("Папка загрузки не найдена.".into());
            }
        }
        for entry in files {
            let parts: Vec<_> = entry.path.split('/').collect();
            if parts.iter().any(|part| !valid_component(part)) {
                return Err("Торрент содержит недопустимый путь.".into());
            }
            let mut path = root.to_owned();
            let mut missing_dir = false;
            for component in &parts[..parts.len() - 1] {
                path.push(component);
                if !payload.lock_directory(&path, !delete && entry.selected, delete)? {
                    missing_dir = true;
                    break;
                }
            }
            if missing_dir {
                continue;
            }
            path.push(parts.last().unwrap());
            let mut options = OpenOptions::new();
            options
                .access_mode(FILE_READ_ATTRIBUTES | if delete { DELETE } else { 0 })
                .share_mode(FILE_SHARE_READ | FILE_SHARE_WRITE)
                .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_BACKUP_SEMANTICS);
            let file = match options.open(&path) {
                Ok(file) => file,
                Err(e) if e.kind() == ErrorKind::NotFound && (delete || !entry.selected) => continue,
                Err(e) if e.kind() == ErrorKind::NotFound => {
                    // Hold a new empty file so the engine cannot follow a replacement during initialization.
                    OpenOptions::new()
                        .read(true)
                        .write(true)
                        .create_new(true)
                        .share_mode(FILE_SHARE_READ | FILE_SHARE_WRITE)
                        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT)
                        .open(&path)
                        .map_err(message)?
                }
                Err(e) => return Err(format!("Не удалось открыть {}. {e}", path.display())),
            };
            let metadata = file.metadata().map_err(message)?;
            if !metadata.is_file() || metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0
            {
                return Err(format!("Недопустимый тип файла {}.", path.display()));
            }
            let mut info: BY_HANDLE_FILE_INFORMATION = unsafe { std::mem::zeroed() };
            if unsafe { GetFileInformationByHandle(file.as_raw_handle(), &mut info) } == 0 {
                return Err(message(io::Error::last_os_error()));
            }
            if info.nNumberOfLinks != 1 {
                return Err(format!(
                    "Файл имеет дополнительные жёсткие ссылки. {}",
                    path.display()
                ));
            }
            if delete && metadata.permissions().readonly() {
                return Err(format!(
                    "Файл доступен только для чтения. {}",
                    path.display()
                ));
            }
            payload.files.push(file);
        }
        Ok(payload)
    }

    fn lock_directory(
        &mut self,
        path: &Path,
        create: bool,
        allow_delete: bool,
    ) -> Result<bool, String> {
        if self.directories.contains_key(path) {
            return Ok(true);
        }
        let mut options = OpenOptions::new();
        options
            .access_mode(FILE_READ_ATTRIBUTES | if allow_delete { DELETE } else { 0 })
            .share_mode(FILE_SHARE_READ | FILE_SHARE_WRITE)
            .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_BACKUP_SEMANTICS);
        let file = match options.open(path) {
            Ok(file) => file,
            Err(e) if e.kind() == ErrorKind::NotFound && create => {
                std::fs::create_dir(path).map_err(message)?;
                options.open(path).map_err(message)?
            }
            Err(e) if e.kind() == ErrorKind::NotFound => return Ok(false),
            Err(e) => return Err(format!("Не удалось открыть {}. {e}", path.display())),
        };
        if !is_regular_directory(&file.metadata().map_err(message)?) {
            return Err(format!(
                "Путь ведёт через ссылку или файл. {}",
                path.display()
            ));
        }
        self.directories.insert(path.to_owned(), file);
        Ok(true)
    }

    pub(super) fn delete_files(mut self) -> Result<(), String> {
        let action = FILE_DISPOSITION_INFO { DeleteFile: true };
        for file in &self.files {
            // Delete the validated file through its handle, with all parent directories pinned.
            if unsafe {
                SetFileInformationByHandle(
                    file.as_raw_handle(),
                    FileDispositionInfo,
                    (&action as *const FILE_DISPOSITION_INFO).cast(),
                    std::mem::size_of_val(&action) as u32,
                )
            } == 0
            {
                return Err(format!(
                    "Не удалось удалить файл. {}",
                    io::Error::last_os_error()
                ));
            }
        }
        // Close file handles first so Windows unlinks them before empty directories are pruned.
        self.files.clear();

        let mut owned_dirs: Vec<PathBuf> = self
            .directories
            .keys()
            .filter(|dir| dir.starts_with(&self.root))
            .cloned()
            .collect();
        owned_dirs.sort_by(|a, b| b.components().count().cmp(&a.components().count()));

        for dir_path in owned_dirs {
            if let Some(dir_handle) = self.directories.remove(&dir_path) {
                let _ = unsafe {
                    SetFileInformationByHandle(
                        dir_handle.as_raw_handle(),
                        FileDispositionInfo,
                        (&action as *const FILE_DISPOSITION_INFO).cast(),
                        std::mem::size_of_val(&action) as u32,
                    )
                };
                drop(dir_handle);
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn deletion_preserves_unlisted_files_and_rejects_shared_files_before_removing_any() {
        let id = "a".repeat(40);
        let folder = std::env::temp_dir()
            .join(format!(
                "frost-payload-{}",
                SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .unwrap()
                    .as_nanos()
            ))
            .join(&id);
        fs::create_dir_all(&folder).unwrap();
        let known = folder.join("one.bin");
        let shared = folder.join("two.bin");
        let extra = folder.join("notes.txt");
        fs::write(&known, b"1").unwrap();
        fs::write(&extra, b"user").unwrap();
        fs::hard_link(&extra, &shared).unwrap();
        let files: Vec<_> = ["one.bin", "two.bin"]
            .iter()
            .enumerate()
            .map(|(index, path)| TorrentFile {
                index,
                path: path.to_string(),
                size_bytes: 1,
                downloaded_bytes: 0,
                selected: true,
            })
            .collect();
        assert!(Payload::open(&folder, &id, &files, true).is_err());
        assert!(Payload::open(&folder, &id, &files, false).is_err());
        assert_eq!(fs::read(&known).unwrap(), b"1");
        fs::remove_file(&shared).unwrap();
        let payload = Payload::open(&folder, &id, &files, true).unwrap();
        payload.delete_files().unwrap();
        assert!(!known.exists());
        assert_eq!(fs::read(&extra).unwrap(), b"user");
        fs::remove_file(extra).unwrap();
        fs::remove_dir(&folder).unwrap();
        fs::remove_dir(folder.parent().unwrap()).unwrap();
    }

    #[test]
    fn deletion_prunes_empty_subdirectories_and_root_folder() {
        let id = "b".repeat(40);
        let base = std::env::temp_dir().join(format!(
            "frost-payload-prune-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let folder = base.join(&id);
        fs::create_dir_all(folder.join("sub/nested")).unwrap();
        fs::write(folder.join("sub/nested/item.bin"), b"1").unwrap();
        let files = vec![TorrentFile {
            index: 0,
            path: "sub/nested/item.bin".into(),
            size_bytes: 1,
            downloaded_bytes: 0,
            selected: true,
        }];
        let payload = Payload::open(&folder, &id, &files, true).unwrap();
        payload.delete_files().unwrap();
        assert!(!folder.exists());
        fs::remove_dir(&base).unwrap();
    }
}
