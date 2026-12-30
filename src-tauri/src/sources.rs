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
            if path.is_absolute()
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

struct Inbox {
    sources: Vec<String>,
    // Some while desktop setup owns the first show, None once the window is ready.
    show_at_start: Option<bool>,
}

pub struct PendingSources(Mutex<Inbox>);

impl PendingSources {
    pub(crate) fn new(initial: Launch) -> Self {
        Self(Mutex::new(Inbox {
            sources: initial.sources,
            show_at_start: Some(initial.foreground),
        }))
    }

    fn append(&self, launch: Launch) -> bool {
        let mut pending = self.0.lock().unwrap();
        pending.sources.extend(launch.sources);
        if let Some(show) = &mut pending.show_at_start {
            *show |= launch.foreground;
            return false;
        }
        launch.foreground
    }

    pub(crate) fn finish_setup(&self) -> bool {
        self.0.lock().unwrap().show_at_start.take().unwrap_or(false)
    }

    fn take(&self) -> Vec<String> {
        std::mem::take(&mut self.0.lock().unwrap().sources)
    }
}

#[tauri::command]
pub fn take_pending_sources(state: State<'_, PendingSources>) -> Vec<String> {
    state.take()
}

pub(crate) fn receive(app: &AppHandle, args: Vec<String>, cwd: String) {
    let launch = Launch::parse(args.into_iter().skip(1), Path::new(&cwd));
    let has_sources = !launch.sources.is_empty();
    let show_now = app.state::<PendingSources>().append(launch);
    if has_sources {
        // A listener joining later drains the same queue on mount.
        if let Err(error) = app.emit_to("main", "frost://sources-changed", ()) {
            eprintln!("Failed to signal pending sources: {error}");
        }
    }
    if show_now {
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
        assert!(!queue.append(launch(&["--background"])));
        assert!(!queue.finish_setup());
        assert!(!queue.append(launch(&["--background"])));
        assert!(queue.append(launch(&["--background", "a.torrent"])));
        assert!(launch(&[]).foreground);
    }

    #[test]
    fn magnet_during_setup_defers_show_until_desktop_is_ready() {
        let queue = PendingSources::new(launch(&["--background"]));
        assert!(!queue.append(launch(&["magnet:?xt=one"])));
        assert_eq!(queue.take(), ["magnet:?xt=one"]);
        assert!(queue.finish_setup());
        assert!(!queue.finish_setup());
        assert!(queue.append(launch(&["magnet:?xt=two"])));
        assert_eq!(queue.take(), ["magnet:?xt=two"]);
    }
}
