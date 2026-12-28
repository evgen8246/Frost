#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod autostart;
mod desktop;
mod notifications;
mod sources;
mod startup;
mod transfer;
mod updates;

use std::path::PathBuf;
use std::time::Instant;
use tauri::Manager;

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
            MessageBoxW(
                std::ptr::null_mut(),
                text.as_ptr(),
                title.as_ptr(),
                MB_OK | MB_ICONERROR,
            );
        }
    }
    #[cfg(not(windows))]
    eprintln!("{message}");
    std::process::exit(1)
}

type ProfileTask = tauri::async_runtime::JoinHandle<Result<transfer::PreparedProfile, String>>;

struct PendingProfile(std::sync::Mutex<Option<ProfileTask>>);

fn read_profile(app: tauri::AppHandle) -> Result<transfer::PreparedProfile, String> {
    let profile = std::env::var_os("FROST_PROFILE_DIR")
        .map(PathBuf::from)
        .filter(|path| path.is_absolute());
    let (output, state) = if let Some(profile) = profile {
        (profile.join("downloads"), profile.join("state"))
    } else {
        let data = app
            .path()
            .app_local_data_dir()
            .map_err(|error| error.to_string())?;
        (
            app.path()
                .download_dir()
                .map_err(|error| error.to_string())?
                .join("Frost"),
            data.join("session"),
        )
    };
    transfer::PreparedProfile::read(output, state)
}

fn initialize(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let setup = Instant::now();
    let task = app
        .state::<PendingProfile>()
        .0
        .lock()
        .unwrap()
        .take()
        .ok_or_else(|| std::io::Error::other("Профиль уже загружен."))?;
    let profile = tauri::async_runtime::block_on(task)?.map_err(std::io::Error::other)?;
    let library = tauri::async_runtime::block_on(transfer::Library::from_profile(profile))
        .map_err(std::io::Error::other)?;
    let library_ready = Instant::now();
    app.manage(desktop::StartupWarning(std::sync::Mutex::new(
        library.network_warning.clone(),
    )));
    app.manage(library);
    // Finish rechecks interrupted by a previous run in the background: they can take minutes
    // and must not keep the window from opening.
    let handle = app.handle().clone();
    tauri::async_runtime::spawn(async move {
        handle.state::<transfer::Library>().recover_rechecks().await;
    });
    desktop::setup(app.handle())?;
    if let Some(timing) = app
        .try_state::<startup::Clock>()
        .and_then(|clock| startup::StartupTiming::new(&clock, setup, library_ready))
    {
        app.manage(timing);
    }
    if app.state::<sources::PendingSources>().show_on_start() {
        desktop::show_window(app.handle().clone()).map_err(std::io::Error::other)?;
    }
    Ok(())
}

fn main() {
    let start = Instant::now();
    let args = std::env::args_os()
        .skip(1)
        .map(|arg| arg.to_string_lossy().into_owned());
    let cwd = std::env::current_dir().unwrap_or_default();
    let initial = sources::Launch::parse(args, &cwd);
    let mut context = tauri::generate_context!();
    // Windows single-instance windows/mutexes are named after the application identifier.
    // An isolated profile can coexist with the installed client and still receive warm launches.
    if let Some(profile) = std::env::var_os("FROST_PROFILE_DIR") {
        context
            .config_mut()
            .identifier
            .push_str(&format!(".qa.{:016x}", autostart::profile_hash(&profile)));
    }
    let app = tauri::Builder::default()
        .manage(sources::PendingSources::new(initial))
        .manage(desktop::Shutdown::default())
        .manage(updates::Updates::default())
        .plugin(tauri_plugin_single_instance::init(sources::receive))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().pubkey(updates::PUBLIC_KEY).build())
        .setup(|app| {
            // Do not return the error: Tauri turns it into a panic that the user never sees.
            if let Err(error) = initialize(app) {
                fatal(&format!("Не удалось запустить Frost.\n\n{error}"));
            }
            Ok(())
        })
        .on_window_event(|window, event| match event {
            tauri::WindowEvent::CloseRequested { api, .. }
                if should_hide_on_close(window.label()) || window.label() == "tray" =>
            {
                api.prevent_close();
                if let Err(error) = window.hide() {
                    eprintln!("Failed to hide Frost window: {error}");
                }
            }
            tauri::WindowEvent::Focused(false) if window.label() == "tray" => {
                let _ = window.hide();
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            sources::take_pending_sources,
            desktop::shutdown,
            updates::check_for_updates,
            updates::install_update,
            desktop::prewarm_tray,
            desktop::tray_menu_action,
            desktop::qa_tray_action,
            desktop::qa_process_id,
            transfer::qa_peer_port,
            transfer::queue::move_torrent,
            transfer::queue::get_settings,
            transfer::queue::save_settings,
            transfer::queue::set_speed_limits,
            transfer::queue::set_theme,
            transfer::add_torrent,
            transfer::add_magnet,
            transfer::inspect_torrent,
            transfer::initial_snapshot,
            transfer::list_torrents,
            transfer::get_torrent_details,
            transfer::get_session_stats,
            transfer::set_file_priority,
            transfer::open_download_folder,
            transfer::pause_torrent,
            transfer::resume_torrent,
            transfer::set_torrents_paused,
            transfer::recheck_torrent,
            transfer::remove_torrent
        ])
        .build(context)
        .unwrap_or_else(|error| fatal(&format!("Не удалось запустить Frost.\n\n{error}")));
    app.manage(startup::Clock::new(start));
    // The single-instance plugin has claimed this profile. Start disk work
    // before Tauri creates the main WebView, but leave networking to setup.
    let handle = app.handle().clone();
    let task = tauri::async_runtime::spawn_blocking(move || read_profile(handle));
    app.manage(PendingProfile(std::sync::Mutex::new(Some(task))));
    app.run(|handle, event| match event {
        tauri::RunEvent::ExitRequested { api, code, .. } => {
            desktop::trace_shutdown("exit requested");
            desktop::on_exit_requested(handle, api, code);
        }
        tauri::RunEvent::Exit => desktop::trace_shutdown("exit event"),
        _ => {}
    });
}
