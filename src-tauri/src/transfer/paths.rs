use std::{fs::Metadata, io, path::{Component, Path, PathBuf}};
use tokio::fs;

pub(super) fn open_folder_in_shell(path: &Path) -> Result<(), String> {
    use std::os::windows::ffi::OsStrExt;
    use std::path::Prefix;
    use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};

    // Explorer expects DOS or UNC syntax for ordinary-length paths.
    let mut components = path.components();
    let mut shell_path = match components.next() {
        Some(Component::Prefix(prefix)) => match prefix.kind() {
            Prefix::VerbatimDisk(letter) => Some(PathBuf::from(format!("{}:\\", char::from(letter)))),
            Prefix::VerbatimUNC(server, share) => {
                let mut unc = std::ffi::OsString::from(r"\\");
                unc.push(server);
                unc.push(r"\");
                unc.push(share);
                Some(PathBuf::from(unc))
            }
            _ => None,
        },
        _ => None,
    };
    let parts = components.filter(|part| *part != Component::RootDir);
    if !parts.clone().all(|part| matches!(part, Component::Normal(name)
        if name.to_str().is_some_and(valid_component)))
    {
        shell_path = None;
    }
    if let Some(shell_path) = &mut shell_path {
        for part in parts {
            shell_path.push(part);
        }
    }
    let path = shell_path
        .as_deref()
        .filter(|path| path.as_os_str().encode_wide().count() < 260)
        .unwrap_or(path);
    let path: Vec<u16> = path.as_os_str().encode_wide().chain(Some(0)).collect();
    let open: Vec<u16> = "open\0".encode_utf16().collect();
    // SAFETY: the validated directory path is NUL-terminated and lives through the call.
    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            open.as_ptr(),
            path.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        )
    };
    if result as isize <= 32 {
        return Err(format!("Не удалось открыть папку загрузки. Код Windows: {}.", result as isize));
    }
    Ok(())
}

pub(super) async fn reserve_output(root: &Path, torrent_name: &str, hash: &str) -> io::Result<PathBuf> {
    if !root.is_absolute() || root.components().any(|part| part == Component::ParentDir) {
        return Err(io::Error::new(io::ErrorKind::InvalidInput, "Выберите существующую папку загрузки."));
    }
    if !is_regular_directory(&fs::symlink_metadata(root).await?) {
        return Err(io::Error::new(io::ErrorKind::InvalidInput, "Папка загрузки должна быть обычным каталогом."));
    }
    let root = fs::canonicalize(root).await?;
    let folder_name = output_folder_name(torrent_name, hash);
    for index in 0..10_000 {
        let dir = if index == 0 {
            root.join(&folder_name)
        } else {
            root.join(format!("{folder_name}-{index}"))
        };
        match fs::create_dir(&dir).await {
            Ok(()) => return Ok(dir),
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {}
            Err(error) => return Err(error),
        }
    }
    Err(io::Error::new(io::ErrorKind::AlreadyExists, "Не удалось выделить папку загрузки."))
}

fn output_folder_name(torrent_name: &str, hash: &str) -> String {
    const MAX_LABEL_UTF16_UNITS: usize = 120;

    let mut label = String::new();
    let mut units = 0;
    for character in torrent_name.chars() {
        let safe = if character.is_control() || "<>:\"/\\|?*".contains(character) {
            '_'
        } else {
            character
        };
        let next_units = safe.len_utf16();
        if units + next_units > MAX_LABEL_UTF16_UNITS {
            break;
        }
        label.push(safe);
        units += next_units;
    }
    while label.ends_with([' ', '.']) {
        label.pop();
    }
    if label.is_empty() {
        label.push_str("torrent");
    }
    if !valid_component(&label) {
        label.insert(0, '_');
    }

    format!("{label}-{hash}")
}

pub(super) fn is_torrent_output(root: &Path, hash: &str) -> bool {
    if !root.is_absolute() || root.components().any(|part| part == Component::ParentDir) {
        return false;
    }
    let Some(name) = root.file_name().and_then(|name| name.to_str()) else {
        return false;
    };
    let hash_suffix = format!("-{hash}");
    let matches_base = |base: &str| {
        base == hash || base.strip_suffix(hash_suffix.as_str()).is_some_and(valid_component)
    };
    matches_base(name)
        || name.rsplit_once('-').is_some_and(|(base, suffix)| {
            !suffix.is_empty() && suffix.bytes().all(|byte| byte.is_ascii_digit())
                && matches_base(base)
        })
}

pub(super) fn is_regular_directory(metadata: &Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        const REPARSE_POINT: u32 = 0x400;
        if metadata.file_attributes() & REPARSE_POINT != 0 {
            return false;
        }
    }
    metadata.is_dir()
}

pub(super) fn valid_component(name: &str) -> bool {
    if name.is_empty() || name.ends_with([' ', '.'])
        || name.chars().any(|c| c.is_control() || "<>:\"/\\|?*".contains(c))
    {
        return false;
    }
    let stem = name.split('.').next().unwrap_or_default().trim_end().to_ascii_uppercase();
    if matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$") {
        return false;
    }
    !stem.strip_prefix("COM").or_else(|| stem.strip_prefix("LPT"))
        .is_some_and(|port| matches!(port, "1"|"2"|"3"|"4"|"5"|"6"|"7"|"8"|"9"|"¹"|"²"|"³"))
}
