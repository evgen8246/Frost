#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod desktop;
mod transfer;

use std::path::PathBuf;
use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

fn should_hide_on_close(window_label: &str) -> bool {
    window_label == "main"
}

#[cfg(test)]
mod tests {
    use super::should_hide_on_close;

    #[test]
    fn only_main_window_is_hidden_on_close() {
        assert!(should_hide_on_close("main"));
        assert!(!should_hide_on_close("settings"));
    }
}

/// Shows a native error box and ends the process. Frost is built with the Windows GUI
/// subsystem, so a panic or a returned error would otherwise leave the user with nothing.
fn fatal(message: &str) -> ! {
    #[cfg(windows)]
    {
        use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK};
        let wide = |text: &str| text.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
        let (text, title) = (wide(message), wide("Frost"));
        // SAFETY: both buffers are NUL-terminated and outlive the call.
        unsafe {
            MessageBoxW(std::ptr::null_mut(), text.as_ptr(), title.as_ptr(), MB_OK | MB_ICONERROR);
        }
    }
    #[cfg(not(windows))]
    eprintln!("{message}");
    std::process::exit(1)
}

fn initialize(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let profile = std::env::var_os("FROST_PROFILE_DIR")
        .map(PathBuf::from)
        .filter(|path| path.is_absolute());
    let (output, state) = if let Some(profile) = profile {
        (profile.join("downloads"), profile.join("state"))
    } else {
        let data = app.path().app_local_data_dir()?;
        (
            app.path().download_dir()?.join("Frost"),
            data.join("session"),
        )
    };
    let library = tauri::async_runtime::block_on(transfer::Library::new(output, state))
        .map_err(std::io::Error::other)?;
    if let Some(warning) = &library.network_warning {
        app.dialog().message(warning.as_str()).title("Frost").show(|_| {});
    }
    app.manage(library);
    // Finish rechecks interrupted by a previous run in the background: they can take minutes
    // and must not keep the window from opening.
    let handle = app.handle().clone();
    tauri::async_runtime::spawn(async move {
        handle.state::<transfer::Library>().recover_rechecks().await;
    });
    desktop::setup(app.handle())?;
    Ok(())
}

fn main() {
    let mut builder = tauri::Builder::default();
    // A second launch must surface the running instance instead of failing on the profile
    // lock. QA runs use their own FROST_PROFILE_DIR and may coexist with a user's Frost.
    // The single-instance plugin has to be registered before every other plugin.
    if std::env::var_os("FROST_PROFILE_DIR").is_none() {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Err(error) = desktop::show_window(app.clone()) {
                eprintln!("Failed to show Frost window: {error}");
            }
        }));
    }
    builder
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Do not return the error: Tauri turns it into a panic that the user never sees.
            if let Err(error) = initialize(app) {
                fatal(&format!("Не удалось запустить Frost.\n\n{error}"));
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if should_hide_on_close(window.label()) {
                    api.prevent_close();
                    if let Err(error) = window.hide() {
                        eprintln!("Failed to hide Frost window: {error}");
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            desktop::shutdown,
            desktop::qa_tray_action,
            transfer::qa_peer_port,
            transfer::queue::move_torrent,
            transfer::queue::get_settings,
            transfer::queue::save_settings,
            transfer::queue::set_speed_limits,
            transfer::add_torrent,
            transfer::add_magnet,
            transfer::inspect_torrent,
            transfer::list_torrents,
            transfer::get_session_stats,
            transfer::pause_torrent,
            transfer::resume_torrent,
            transfer::recheck_torrent,
            transfer::remove_torrent
        ])
        .build(tauri::generate_context!())
        .unwrap_or_else(|error| fatal(&format!("Не удалось запустить Frost.\n\n{error}")))
        .run(|handle, event| {
            if let tauri::RunEvent::Exit = event {
                if let Some(library) = handle.try_state::<transfer::Library>() {
                    tauri::async_runtime::block_on(library.stop());
                }
            }
        });
}
