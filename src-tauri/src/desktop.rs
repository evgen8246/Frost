mod tray;

use crate::transfer::Library;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, ExitRequestApi, Manager};
use tray::tooltip;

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
        if code == Some(0) && crate::updates::install_on_exit(&app).is_err() {
            let message = if app.state::<Library>().settings().language == "en" {
                "Could not start the Frost update. Please try again next time."
            } else {
                "Не удалось запустить обновление Frost. Повторите попытку при следующем запуске."
            };
            app.dialog().message(message).title("Frost").blocking_show();
        }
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
pub async fn tray_menu_action(app: AppHandle, action: String) -> Result<(), String> {
    if let Some(tray) = app.get_webview_window("tray") {
        let _ = tray.hide();
    }
    match action.as_str() {
        "add" | "settings" => show_window(app.clone()).and_then(|_| {
            app.emit_to("main", "frost://action", action)
                .map_err(|e| e.to_string())
        }),
        _ => run_tray_action(&app, &action).await,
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

fn system_transparency_enabled() -> bool {
    winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
        .open_subkey(r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize")
        .and_then(|key| key.get_value::<u32, _>("EnableTransparency"))
        .is_ok_and(|enabled| enabled == 1)
}

fn wants_acrylic(opacity: f64, system_enabled: bool) -> bool {
    opacity < 1.0 && system_enabled
}

#[cfg(windows)]
fn hide_dwm_border(window: &tauri::WebviewWindow, round_corners: bool) {
    use windows_sys::Win32::Graphics::Dwm::{
        DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_COLOR_NONE,
        DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND, DWMWCP_ROUND,
    };

    let Ok(raw_hwnd) = window.as_ref().window().hwnd() else {
        return;
    };
    let hwnd = raw_hwnd.0 as windows_sys::Win32::Foundation::HWND;
    let color = DWMWA_COLOR_NONE;
    let corner = if round_corners { DWMWCP_ROUND } else { DWMWCP_DONOTROUND };
    unsafe {
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_BORDER_COLOR as u32,
            &color as *const u32 as *const _,
            std::mem::size_of::<u32>() as u32,
        );
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_WINDOW_CORNER_PREFERENCE as u32,
            &corner as *const i32 as *const _,
            std::mem::size_of::<i32>() as u32,
        );
    }
}

#[cfg(not(windows))]
fn hide_dwm_border(_window: &tauri::WebviewWindow, _round_corners: bool) {}

fn set_backdrop(window: &tauri::WebviewWindow, enable: bool) -> tauri::Result<()> {
    use tauri::window::Color;
    // Keep WebView2's DirectComposition surface transparent; never use SetWindowRgn
    // because it breaks DWM frame extension and reveals the native Win32 titlebar.
    let webview = window.as_ref();
    webview.window().set_background_color(None)?;
    webview.set_background_color(Some(Color(0, 0, 0, 0)))?;
    let _ = window_vibrancy::clear_blur(window);
    if enable {
        let _ = window_vibrancy::apply_acrylic(window, None);
    } else {
        let _ = window_vibrancy::clear_acrylic(window);
    }
    hide_dwm_border(window, enable);
    Ok(())
}

#[tauri::command]
pub(crate) fn prewarm_tray(app: AppHandle, entry_ms: Option<u64>, ready_ms: Option<u64>) {
    if let Some(timing) = app.try_state::<crate::startup::StartupTiming>() {
        timing.record(entry_ms.unwrap_or_default(), ready_ms.unwrap_or_default());
    }
    if *app.state::<Shutdown>().0.lock().unwrap() == ShutdownState::Running {
        tray::prewarm_tray(app);
    }
}

pub fn setup(app: &AppHandle) -> tauri::Result<()> {
    let initial = app.state::<Library>().settings();
    let window = app
        .get_webview_window("main")
        .ok_or(tauri::Error::WindowNotFound)?;
    let mut acrylic = wants_acrylic(initial.opacity, system_transparency_enabled());
    set_backdrop(&window, acrylic)?;
    let tray = tray::install(app)?;
    let app = app.clone();
    let snapshots = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut timer = tokio::time::interval(Duration::from_millis(750));
        timer.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        let mut previous = None;
        loop {
            let library = snapshots.state::<Library>();
            let requested = tokio::select! {
                _ = timer.tick() => false,
                _ = library.wait_snapshot_request() => true,
            };
            if *snapshots.state::<Shutdown>().0.lock().unwrap() != ShutdownState::Running {
                break;
            }
            let snapshot = if requested {
                Some(library.initial_snapshot().await)
            } else {
                library.try_snapshot()
            };
            if let Some(snapshot) = snapshot {
                if previous.as_ref() != Some(&snapshot)
                    && snapshots.emit_to("main", "frost://snapshot", &snapshot).is_ok()
                {
                    previous = Some(snapshot);
                }
            }
        }
    });
    tauri::async_runtime::spawn(async move {
        let mut previous = None;
        let mut last_error = None;
        let mut completed = std::collections::HashSet::new();
        let mut previous_appearance = (
            initial.language.clone(),
            initial.theme.clone(),
            initial.opacity,
        );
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
            let (count, activity) = library.desktop_activity(&completed);
            crate::notifications::check(&app, &mut completed, activity, settings.notifications, english);
            let appearance = (
                settings.language.clone(),
                settings.theme.clone(),
                settings.opacity,
            );
            if appearance != previous_appearance {
                tray::sync(&app, &settings);
                previous_appearance = appearance;
            }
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
    use super::{qa_process_id, tooltip, tray::tray_popup_position, wants_acrylic, ShutdownState};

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

    #[test]
    fn tray_popup_position_stays_inside_work_area() {
        let (x, y) = tray_popup_position(1850, 1055, 228, 240, 0, 0, 1920, 1032);
        assert_eq!((x, y), (1686, 786));
        let (lx, ly) = tray_popup_position(20, 10, 228, 240, 0, 48, 1920, 1032);
        assert_eq!((lx, ly), (6, 54));
    }
}
