use super::{report, set_backdrop, show_window};
use crate::transfer::{queue::Settings, Library};
use serde::Serialize;
use tauri::{
    tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, PhysicalPosition,
};

pub(super) fn install(app: &AppHandle) -> tauri::Result<TrayIcon<tauri::Wry>> {
    let tray_window = tauri::WebviewWindowBuilder::new(
        app,
        "tray",
        tauri::WebviewUrl::App("index.html?view=tray".into()),
    )
    .title("Frost Tray")
    .inner_size(TRAY_MENU_WIDTH, TRAY_MENU_HEIGHT)
    .resizable(false)
    .decorations(false)
    .transparent(true)
    .shadow(false)
    .always_on_top(true)
    .skip_taskbar(true)
    .visible(false)
    .build()?;
    set_backdrop(&tray_window, false)?;
    TrayIconBuilder::with_id("frost")
        .icon(
            app.default_window_icon()
                .ok_or(tauri::Error::AssetNotFound("icon.ico".into()))?
                .clone(),
        )
        .tooltip("Frost")
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| match event {
            TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } => {
                let app = tray.app_handle();
                if let Some(tray_win) = app.get_webview_window("tray") {
                    let _ = tray_win.hide();
                }
                report(app, show_window(app.clone()));
            }
            TrayIconEvent::Click {
                button: MouseButton::Right,
                button_state: MouseButtonState::Up,
                position,
                ..
            } => {
                toggle_tray_menu(tray.app_handle(), position);
            }
            _ => {}
        })
        .build(app)
}

pub(super) fn sync(app: &AppHandle, settings: &Settings) {
    let _ = app.emit_to(
        "tray",
        "frost://tray-sync",
        tray_sync_payload(&settings.language, &settings.theme, settings.opacity),
    );
}

const TRAY_MENU_WIDTH: f64 = 228.0;
const TRAY_MENU_HEIGHT: f64 = 240.0;

#[derive(Clone, Serialize)]
struct TraySyncPayload {
    language: String,
    theme: String,
    opacity: f64,
}

fn tray_sync_payload(language: &str, theme: &str, opacity: f64) -> TraySyncPayload {
    TraySyncPayload {
        language: language.to_owned(),
        theme: theme.to_owned(),
        opacity,
    }
}

pub(super) fn tray_popup_position(
    cursor_x: i32,
    cursor_y: i32,
    popup_w: i32,
    popup_h: i32,
    work_x: i32,
    work_y: i32,
    work_w: i32,
    work_h: i32,
) -> (i32, i32) {
    let margin = 6;
    let min_x = work_x + margin;
    let max_x = (work_x + work_w - popup_w - margin).max(min_x);
    let min_y = work_y + margin;
    let max_y = (work_y + work_h - popup_h - margin).max(min_y);
    let x = (cursor_x - popup_w / 2).clamp(min_x, max_x);
    let y = (cursor_y - popup_h - 10).clamp(min_y, max_y);
    (x, y)
}

fn toggle_tray_menu(app: &AppHandle, cursor: PhysicalPosition<f64>) {
    let Some(tray_win) = app.get_webview_window("tray") else {
        return;
    };
    if tray_win.is_visible().unwrap_or(false) {
        let _ = tray_win.hide();
        return;
    }
    let cx = cursor.x.round() as i32;
    let cy = cursor.y.round() as i32;
    let monitor = tray_win
        .available_monitors()
        .ok()
        .and_then(|list| {
            list.into_iter().find(|m| {
                let p = m.position();
                let s = m.size();
                cx >= p.x && cx < p.x + s.width as i32 && cy >= p.y && cy < p.y + s.height as i32
            })
        })
        .or_else(|| tray_win.primary_monitor().ok().flatten());
    if let Some(m) = monitor {
        let scale = m.scale_factor();
        let area = m.work_area();
        let pw = (TRAY_MENU_WIDTH * scale).round() as i32;
        let ph = (TRAY_MENU_HEIGHT * scale).round() as i32;
        let (x, y) = tray_popup_position(
            cx,
            cy,
            pw,
            ph,
            area.position.x,
            area.position.y,
            area.size.width as i32,
            area.size.height as i32,
        );
        let _ = tray_win.set_position(PhysicalPosition::new(x, y));
    }
    let settings = app.state::<Library>().settings();
    sync(app, &settings);
    let _ = tray_win.show();
    let _ = tray_win.set_focus();
}

pub(super) fn tooltip(english: bool, count: usize) -> String {
    let label = if english {
        "Active downloads"
    } else {
        "Активные загрузки"
    };
    format!("Frost · {label}: {count}")
}
