use crate::transfer::Library;
use std::collections::{HashMap, HashSet};
use tauri::{AppHandle, Emitter, Manager};
use tauri_winrt_notification::Toast;

pub fn check(app: &AppHandle, observed: &mut HashSet<String>, enabled: bool, english: bool) {
    let snapshot = app.state::<Library>().completed_downloads();
    let completions = take_new(observed, snapshot);
    if completions.is_empty() || !enabled {
        return;
    }
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    if window.is_visible().unwrap_or(true) && !window.is_minimized().unwrap_or(false) {
        return;
    }
    for (id, name) in completions {
        let result = show(app, &name, english);
        match result {
            Ok(()) => {
                #[cfg(feature = "qa-controls")]
                let _ = app.emit_to("main", "frost://completion-notified", &id);
            }
            Err(error) => {
                let message = if english {
                    "Windows could not show the notification"
                } else {
                    "Windows не удалось показать уведомление"
                };
                let _ = app.emit_to("main", "frost://error", format!("{message}: {error}"));
            }
        }
        let _ = id;
    }
}

fn take_new(
    observed: &mut HashSet<String>,
    snapshot: HashMap<String, Option<String>>,
) -> Vec<(String, String)> {
    // Forget removed torrents. A pause or recheck keeps the entry and its notification history.
    observed.retain(|id| snapshot.contains_key(id));
    snapshot
        .into_iter()
        .filter_map(|(id, name)| {
            let name = name?;
            observed.insert(id.clone()).then_some((id, name))
        })
        .collect()
}

fn show(app: &AppHandle, name: &str, english: bool) -> Result<(), String> {
    let app_id = &app.config().identifier;
    // Give unpackaged dev builds and their QA profiles their own named toast source as well.
    let source = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
        .create_subkey(format!(r"Software\Classes\AppUserModelId\{app_id}"))
        .map_err(|e| e.to_string())?
        .0;
    source
        .set_value("DisplayName", &"Frost")
        .map_err(|e| e.to_string())?;
    Toast::new(app_id)
        .title(if english {
            "Download complete"
        } else {
            "Загрузка завершена"
        })
        .text1(name)
        .show()
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn completed_transfers_are_announced_once_until_removed() {
        let mut seen = HashSet::new();
        let snapshot = |done: bool| HashMap::from([("hash".into(), done.then(|| "video".into()))]);
        assert!(take_new(&mut seen, snapshot(false)).is_empty());
        assert_eq!(take_new(&mut seen, snapshot(true)).len(), 1);
        assert!(take_new(&mut seen, snapshot(true)).is_empty());
        assert!(take_new(&mut seen, snapshot(false)).is_empty());
        assert!(take_new(&mut seen, snapshot(true)).is_empty());
        take_new(&mut seen, HashMap::new());
        assert_eq!(take_new(&mut seen, snapshot(true)).len(), 1);
    }
}
