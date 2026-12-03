use std::{
    ffi::{OsStr, OsString},
    io::{self, ErrorKind},
    path::Path,
};
use winreg::{
    enums::{HKEY_CURRENT_USER, KEY_SET_VALUE},
    RegKey,
};

const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";

pub fn profile_hash(profile: &OsStr) -> u64 {
    profile
        .to_string_lossy()
        .bytes()
        .fold(0xcbf29ce484222325, |hash, byte| {
            (hash ^ u64::from(byte)).wrapping_mul(0x100000001b3)
        })
}

fn key_name() -> String {
    match std::env::var_os("FROST_PROFILE_DIR") {
        Some(profile) => format!(r"Software\Frost\QA\{:016x}\Run", profile_hash(&profile)),
        None => RUN.to_owned(),
    }
}

fn command(exe: &Path) -> OsString {
    let mut value = OsString::from("\"");
    value.push(exe);
    value.push("\" --background");
    value
}

fn read() -> io::Result<Option<OsString>> {
    let result = RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey(key_name())
        .and_then(|key| key.get_value("Frost"));
    match result {
        Ok(value) => Ok(Some(value)),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

fn write(value: Option<&OsString>) -> io::Result<()> {
    let root = RegKey::predef(HKEY_CURRENT_USER);
    match value {
        Some(cmd) => root.create_subkey(key_name())?.0.set_value("Frost", cmd),
        None => match root
            .open_subkey_with_flags(key_name(), KEY_SET_VALUE)
            .and_then(|key| key.delete_value("Frost"))
        {
            Err(e) if e.kind() == ErrorKind::NotFound => Ok(()),
            result => result,
        },
    }
}

fn registry_error(e: io::Error) -> String {
    format!("Не удалось обновить автозапуск Frost. {e}")
}

pub fn enabled() -> Result<bool, String> {
    let exe = std::env::current_exe().map_err(registry_error)?;
    Ok(read().map_err(registry_error)?.as_ref() == Some(&command(&exe)))
}

// Windows controls startup. Commit the profile only after the registry update succeeds.
pub fn save(enabled: bool, persist: impl FnOnce() -> Result<(), String>) -> Result<(), String> {
    let exe = std::env::current_exe().map_err(registry_error)?;
    let cmd = command(&exe);
    let previous = read().map_err(registry_error)?;
    let next = enabled.then_some(&cmd);
    if previous.as_ref() == next || (!enabled && previous.as_ref() != Some(&cmd)) {
        return persist();
    }
    write(next).map_err(registry_error)?;
    if let Err(error) = persist() {
        write(previous.as_ref()).map_err(|e| format!("{error}. {}", registry_error(e)))?;
        return Err(error);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn exact_path_and_background_argument_are_registered_separately() {
        assert_eq!(
            command(Path::new(r"C:\Мои программы\Frost.exe")),
            OsStr::new(r#""C:\Мои программы\Frost.exe" --background"#)
        );
    }
    #[test]
    fn qa_keys_are_deterministic_and_distinct() {
        assert_eq!(profile_hash(OsStr::new("abc")), 0xe71fa2190541574b);
        assert_ne!(
            profile_hash(OsStr::new("one")),
            profile_hash(OsStr::new("two"))
        );
    }
}
