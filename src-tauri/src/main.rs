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

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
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
            desktop::setup(app.handle())?;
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
        .expect("Failed to build Frost")
        .run(|handle, event| {
            if let tauri::RunEvent::Exit = event {
                let library = handle.state::<transfer::Library>();
                tauri::async_runtime::block_on(library.stop());
            }
        });
}
