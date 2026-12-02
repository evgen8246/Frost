use crate::transfer::Library;
use std::time::Duration;
use tauri::{
    menu::MenuBuilder,
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager,
};

pub(crate) fn show_window(app: AppHandle) -> Result<(), String> {
    let win = app
        .get_webview_window("main")
        .ok_or("Не удалось найти окно Frost.")?;
    win.show()
        .and_then(|_| win.unminimize())
        .and_then(|_| win.set_focus())
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn shutdown(app: AppHandle) {
    // The Exit handler joins Library::stop before the process terminates.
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

pub fn setup(app: &AppHandle) -> tauri::Result<()> {
    let menu = MenuBuilder::new(app)
        .text("open", "Открыть Frost")
        .text("add", "Добавить торрент")
        .separator()
        .text("pause", "Приостановить все")
        .text("resume", "Возобновить все")
        .separator()
        .text("settings", "Настройки")
        .text("quit", "Выйти из приложения")
        .build()?;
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
    tauri::async_runtime::spawn(async move {
        let mut previous = None;
        let mut last_error = None;
        loop {
            let library = app.state::<Library>();
            let error = library.tick_queue().await.err();
            if error != last_error {
                if let Some(message) = &error { let _ = app.emit_to("main", "frost://error", message); }
                last_error = error;
            }
            let count = library.active_downloads();
            if previous != Some(count)
                && tray
                    .set_tooltip(Some(format!("Frost · Активные загрузки: {count}")))
                    .is_ok()
            {
                previous = Some(count);
            }
            tokio::time::sleep(Duration::from_secs(1)).await;
        }
    });
    Ok(())
}
