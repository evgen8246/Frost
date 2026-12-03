use crate::transfer::Library;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuBuilder},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, ExitRequestApi, Manager,
};

use tauri_plugin_dialog::DialogExt;

pub(crate) struct StartupWarning(pub std::sync::Mutex<Option<String>>);

#[derive(Debug, Default, PartialEq, Eq)]
enum ShutdownState {
    #[default]
    Running,
    Stopping,
    Stopped,
}

#[derive(Default)]
pub(crate) struct Shutdown(Mutex<ShutdownState>);

impl ShutdownState {
    fn start(&mut self) -> bool {
        if *self != Self::Running {
            return false;
        }
        *self = Self::Stopping;
        true
    }
}

pub(crate) fn on_exit_requested(app: &AppHandle, api: ExitRequestApi, code: Option<i32>) {
    let shutdown = app.state::<Shutdown>();
    let mut state = shutdown.0.lock().unwrap();
    if *state == ShutdownState::Stopped {
        return;
    }
    api.prevent_exit();
    if !state.start() {
        return;
    }
    drop(state);

    // Stop transfers while the desktop event loop can still service WebView and tray work.
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        trace_shutdown("stopping library");
        app.state::<Library>().stop().await;
        trace_shutdown("library stopped");
        *app.state::<Shutdown>().0.lock().unwrap() = ShutdownState::Stopped;
        app.exit(code.unwrap_or(0));
    });
}

pub(crate) fn trace_shutdown(_stage: &str) {
    #[cfg(feature = "qa-controls")]
    {
        use std::io::Write;
        use std::path::PathBuf;
        let Some(profile) = std::env::var_os("FROST_PROFILE_DIR").map(PathBuf::from) else {
            return;
        };
        if profile.is_absolute() {
            if let Ok(mut log) = std::fs::OpenOptions::new()
                .create(true)
                .append(true)
                .open(profile.join("shutdown.trace"))
            {
                let _ = writeln!(log, "{} {_stage}", std::process::id());
            }
        }
    }
}

pub(crate) fn show_window(app: AppHandle) -> Result<(), String> {
    let win = app
        .get_webview_window("main")
        .ok_or("Не удалось найти окно Frost.")?;
    win.show()
        .and_then(|_| win.unminimize())
        .and_then(|_| win.set_focus())
        .map_err(|error| error.to_string())?;
    if let Some(state) = app.try_state::<StartupWarning>() {
        if let Some(warning) = state.0.lock().unwrap().take() {
            app.dialog().message(warning).title("Frost").show(|_| {});
        }
    }
    Ok(())
}

#[tauri::command]
pub fn shutdown(app: AppHandle) {
    trace_shutdown("shutdown command");
    app.exit(0);
}

fn report(app: &AppHandle, result: Result<(), String>) {
    if let Err(error) = result {
        let _ = show_window(app.clone());
        let _ = app.emit_to("main", "frost://error", error);
    }
}

async fn run_tray_action(app: &AppHandle, action: &str) -> Result<(), String> {
    match action {
        "open" => show_window(app.clone()),
        "pause" | "resume" => {
            let pause = action == "pause";
            let app = app.clone();
            app.state::<Library>().set_all_paused(pause).await
        }
        "quit" => {
            trace_shutdown("tray quit");
            app.exit(0);
            Ok(())
        }
        _ => Err("Неизвестная команда трея.".into()),
    }
}

#[tauri::command]
pub async fn qa_tray_action(app: AppHandle, action: String) -> Result<(), String> {
    #[cfg(feature = "qa-controls")]
    {
        return run_tray_action(&app, &action).await;
    }
    #[cfg(not(feature = "qa-controls"))]
    {
        let _ = (app, action);
        Err("Команда доступна только в QA-сборке.".into())
    }
}

#[tauri::command]
pub fn qa_process_id() -> Result<u32, String> {
    if cfg!(feature = "qa-controls") {
        Ok(std::process::id())
    } else {
        Err("Команда доступна только в QA-сборке.".into())
    }
}

const TRAY_ITEMS: [(&str, &str, &str); 6] = [
    ("open", "Открыть Frost", "Open Frost"),
    ("add", "Добавить торрент", "Add torrent"),
    ("pause", "Приостановить все", "Pause all"),
    ("resume", "Возобновить все", "Resume all"),
    ("settings", "Настройки", "Settings"),
    ("quit", "Выйти из приложения", "Quit Frost"),
];

fn menu_for(app: &AppHandle, english: bool) -> tauri::Result<Menu<tauri::Wry>> {
    let mut menu = MenuBuilder::new(app);
    for (id, ru, en) in TRAY_ITEMS {
        if matches!(id, "pause" | "settings") {
            menu = menu.separator();
        }
        menu = menu.text(id, if english { en } else { ru });
    }
    menu.build()
}

fn tooltip(english: bool, count: usize) -> String {
    let label = if english {
        "Active downloads"
    } else {
        "Активные загрузки"
    };
    format!("Frost · {label}: {count}")
}

fn system_transparency_enabled() -> bool {
    winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
        .open_subkey(r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize")
        .and_then(|key| key.get_value::<u32, _>("EnableTransparency"))
        .is_ok_and(|enabled| enabled == 1)
}

fn wants_acrylic(opacity: f64, system_enabled: bool) -> bool {
    opacity < 1.0 && system_enabled
}

fn set_backdrop(window: &tauri::WebviewWindow, enable: bool) -> tauri::Result<()> {
    use tauri::window::Color;
    // Keep WebView2 opaque until Windows has accepted the desktop backdrop.
    if enable && window_vibrancy::apply_acrylic(window, Some((16, 18, 25, 160))).is_ok() {
        let webview = window.as_ref();
        // Tao paints an opaque RGB brush even for an alpha-zero background color.
        webview.window().set_background_color(None)?;
        webview.set_background_color(Some(Color(0, 0, 0, 0)))
    } else {
        window.set_background_color(Some(Color(16, 18, 25, 255)))?;
        let _ = window_vibrancy::clear_acrylic(window);
        Ok(())
    }
}

pub fn setup(app: &AppHandle) -> tauri::Result<()> {
    let initial = app.state::<Library>().settings();
    let mut menu_english = initial.language == "en";
    let menu = menu_for(app, menu_english)?;
    let window = app
        .get_webview_window("main")
        .ok_or(tauri::Error::WindowNotFound)?;
    let mut acrylic = wants_acrylic(initial.opacity, system_transparency_enabled());
    set_backdrop(&window, acrylic)?;
    let tray = TrayIconBuilder::with_id("frost")
        .icon(
            app.default_window_icon()
                .ok_or(tauri::Error::AssetNotFound("icon.ico".into()))?
                .clone(),
        )
        .menu(&menu)
        .tooltip("Frost")
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| {
            if matches!(
                event,
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                }
            ) {
                let app = tray.app_handle();
                report(app, show_window(app.clone()));
            }
        })
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => {
                let result = show_window(app.clone());
                report(app, result);
            }
            action @ ("add" | "settings") => report(
                app,
                show_window(app.clone()).and_then(|_| {
                    app.emit_to("main", "frost://action", action)
                        .map_err(|e| e.to_string())
                }),
            ),
            action @ ("pause" | "resume" | "quit") => {
                let app = app.clone();
                let action = action.to_owned();
                tauri::async_runtime::spawn(async move {
                    let result = run_tray_action(&app, &action).await;
                    report(&app, result);
                });
            }
            _ => {}
        })
        .build(app)?;
    let app = app.clone();
    let snapshots = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut timer = tokio::time::interval(Duration::from_millis(750));
        timer.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            timer.tick().await;
            if *snapshots.state::<Shutdown>().0.lock().unwrap() != ShutdownState::Running {
                break;
            }
            if let Some(snapshot) = snapshots.state::<Library>().try_snapshot() {
                let _ = snapshots.emit_to("main", "frost://snapshot", snapshot);
            }
        }
    });
    tauri::async_runtime::spawn(async move {
        let mut previous = None;
        let mut last_error = None;
        let mut completed = std::collections::HashSet::new();
        loop {
            if *app.state::<Shutdown>().0.lock().unwrap() != ShutdownState::Running {
                break;
            }
            let library = app.state::<Library>();
            let error = library.tick_queue().await.err();
            if error != last_error {
                if let Some(message) = &error {
                    let _ = app.emit_to("main", "frost://error", message);
                }
                last_error = error;
            }
            let settings = library.settings();
            let english = settings.language == "en";
            crate::notifications::check(&app, &mut completed, settings.notifications, english);
            if english != menu_english
                && menu_for(&app, english)
                    .and_then(|menu| tray.set_menu(Some(menu)))
                    .is_ok()
            {
                menu_english = english;
            }
            let count = library.active_downloads();
            if previous != Some((english, count))
                && tray.set_tooltip(Some(tooltip(english, count))).is_ok()
            {
                previous = Some((english, count));
            }
            let requested = wants_acrylic(
                settings.opacity,
                settings.opacity < 1.0 && system_transparency_enabled(),
            );
            if requested != acrylic {
                let window = window.clone();
                if app
                    .run_on_main_thread(move || {
                        if let Err(error) = set_backdrop(&window, requested) {
                            eprintln!("Failed to set window backdrop: {error}");
                        }
                    })
                    .is_ok()
                {
                    acrylic = requested;
                }
            }
            tokio::time::sleep(Duration::from_secs(1)).await;
        }
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{qa_process_id, tooltip, wants_acrylic, ShutdownState};

    #[test]
    fn process_id_is_only_exposed_in_a_qa_build() {
        if cfg!(feature = "qa-controls") {
            assert_eq!(qa_process_id(), Ok(std::process::id()));
        } else {
            assert!(qa_process_id().is_err());
        }
    }

    #[test]
    fn library_shutdown_starts_only_once() {
        let mut state = ShutdownState::default();
        assert!(state.start());
        assert_eq!(state, ShutdownState::Stopping);
        assert!(!state.start());
        state = ShutdownState::Stopped;
        assert!(!state.start());
        assert_eq!(state, ShutdownState::Stopped);
    }

    #[test]
    fn opacity_and_system_preference_must_both_allow_acrylic() {
        assert!(wants_acrylic(0.0, true));
        assert!(wants_acrylic(0.6, true));
        assert!(!wants_acrylic(1.0, true));
        assert!(!wants_acrylic(0.6, false));
    }

    #[test]
    fn status_tooltip_follows_saved_language_even_for_the_same_count() {
        assert_eq!(tooltip(false, 2), "Frost · Активные загрузки: 2");
        assert_eq!(tooltip(true, 2), "Frost · Active downloads: 2");
    }
}
