use std::{path::Path, sync::Mutex};
use tauri::{AppHandle, Emitter, Manager, State};

#[derive(Default)]
pub(crate) struct Launch {
    sources: Vec<String>,
    foreground: bool,
}

impl Launch {
    pub(crate) fn parse(args: impl IntoIterator<Item = String>, cwd: &Path) -> Self {
        let mut sources = Vec::new();
        let mut background = false;
        for arg in args {
            if arg == "--background" {
                background = true;
                continue;
            }
            if arg
                .get(..8)
                .is_some_and(|prefix| prefix.eq_ignore_ascii_case("magnet:?"))
            {
                sources.push(format!("magnet:?{}", &arg[8..]));
                continue;
            }
            if arg.contains("://") {
                continue;
            }
            let path = cwd.join(&arg);
            if crate::transfer::is_local_disk_path(&path)
                && path
                    .extension()
                    .and_then(|ext| ext.to_str())
                    .is_some_and(|ext| ext.eq_ignore_ascii_case("torrent"))
            {
                sources.push(path.to_string_lossy().into_owned());
            }
        }
        let foreground = !background || !sources.is_empty();
        Self {
            sources,
            foreground,
        }
    }
}

pub struct PendingSources(Mutex<Launch>);

impl PendingSources {
    pub(crate) fn new(initial: Launch) -> Self {
        Self(Mutex::new(initial))
    }

    fn append(&self, launch: Launch) {
        let mut pending = self.0.lock().unwrap();
        pending.foreground |= launch.foreground;
        pending.sources.extend(launch.sources);
    }

    pub(crate) fn show_on_start(&self) -> bool {
        self.0.lock().unwrap().foreground
    }

    fn take(&self) -> Vec<String> {
        std::mem::take(&mut self.0.lock().unwrap().sources)
    }
}

#[tauri::command]
pub fn take_pending_sources(
    window: tauri::WebviewWindow,
    state: State<'_, PendingSources>,
) -> Result<Vec<String>, String> {
    crate::desktop::require_window(&window, &["main"])?;
    Ok(state.take())
}

pub(crate) fn receive(app: &AppHandle, args: Vec<String>, cwd: String) {
    let launch = Launch::parse(args.into_iter().skip(1), Path::new(&cwd));
    let foreground = launch.foreground;
    let has_sources = !launch.sources.is_empty();
    app.state::<PendingSources>().append(launch);
    if has_sources {
        // A listener joining later drains the same queue on mount.
        if let Err(error) = app.emit_to("main", "frost://sources-changed", ()) {
            eprintln!("Failed to signal pending sources: {error}");
        }
    }
    if foreground && app.try_state::<crate::transfer::Library>().is_some() {
        if let Err(error) = crate::desktop::show_window(app.clone()) {
            eprintln!("Failed to show Frost window: {error}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn launch(args: &[&str]) -> Launch {
        Launch::parse(
            args.iter().map(|s| s.to_string()),
            Path::new(r"C:\Каталог отправителя"),
        )
    }

    #[test]
    fn honors_sender_directory_and_preserves_magnet_parameters() {
        let launch = launch(&[
            "File One.TORRENT",
            r"D:\два.torrent",
            "MAGNET:?xt=urn:btih:test&dn=Foo%20bar",
            "https://host/a.torrent",
            "readme.txt",
        ]);
        assert!(launch.foreground);
        assert_eq!(
            launch.sources,
            [
                r"C:\Каталог отправителя\File One.TORRENT",
                r"D:\два.torrent",
                "magnet:?xt=urn:btih:test&dn=Foo%20bar"
            ]
        );
    }

    #[test]
    fn drains_cold_and_warm_requests_once_in_delivery_order() {
        let queue = PendingSources::new(launch(&["a.torrent"]));
        queue.append(launch(&["magnet:?xt=one", "b.torrent"]));
        assert_eq!(
            queue.take(),
            [
                r"C:\Каталог отправителя\a.torrent",
                "magnet:?xt=one",
                r"C:\Каталог отправителя\b.torrent"
            ]
        );
        assert!(queue.take().is_empty());
        queue.append(launch(&["c.torrent"]));
        assert_eq!(queue.take().len(), 1);
    }

    #[test]
    fn background_start_only_stays_hidden_without_a_foreground_request() {
        let queue = PendingSources::new(launch(&["--background"]));
        queue.append(launch(&["--background"]));
        assert!(!queue.show_on_start());
        queue.append(launch(&["--background", "a.torrent"]));
        assert!(queue.show_on_start());
        assert!(launch(&[]).foreground);
    }

    #[cfg(windows)]
    #[test]
    fn ignores_unc_and_traversal_torrent_arguments() {
        let launch = launch(&[
            r"\\attacker\share\evil.torrent",
            r"\\.\pipe\evil.torrent",
            r"..\outside.torrent",
            "ok.torrent",
        ]);
        assert_eq!(launch.sources, [r"C:\Каталог отправителя\ok.torrent"]);
    }
}
