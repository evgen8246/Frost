use super::{inspect_bytes, metadata::MAX_METADATA, Library};
use librqbit::{AddTorrent, AddTorrentOptions, AddTorrentResponse, Magnet};
use std::{
    collections::HashMap,
    future::Future,
    net::SocketAddr,
    sync::{Arc, Mutex, Weak},
    time::Duration,
};
use tauri::Url;
use tokio::sync::{OnceCell, Semaphore};

const MAGNET_TIMEOUT: Duration = Duration::from_secs(60);
const MAX_ACTIVE_PREVIEWS: usize = 2;

#[derive(Clone)]
pub(super) struct MagnetMetadata {
    pub(super) bytes: Vec<u8>,
    pub(super) peers: Option<Vec<SocketAddr>>,
}

#[derive(Default)]
struct PreviewRequests {
    by_url: HashMap<Url, Weak<OnceCell<MagnetMetadata>>>,
    // Keep the last successful preview for confirmation in the add dialog.
    last_success: Option<Arc<OnceCell<MagnetMetadata>>>,
}

pub(super) struct MagnetPreviews {
    requests: Mutex<PreviewRequests>,
    slots: Semaphore,
}

impl Default for MagnetPreviews {
    fn default() -> Self {
        Self {
            requests: Mutex::default(),
            slots: Semaphore::new(MAX_ACTIVE_PREVIEWS),
        }
    }
}

impl MagnetPreviews {
    async fn resolve(
        &self,
        url: &Url,
        timeout: Duration,
        fetch: impl Future<Output = Result<MagnetMetadata, String>>,
    ) -> Result<MagnetMetadata, String> {
        let request = {
            let mut requests = self.requests.lock().unwrap();
            requests.by_url.retain(|_, entry| entry.strong_count() > 0);
            match requests.by_url.get(url).and_then(Weak::upgrade) {
                Some(request) => request,
                None => {
                    let request = Arc::new(OnceCell::new());
                    requests.by_url.insert(url.clone(), Arc::downgrade(&request));
                    request
                }
            }
        };
        // The deadline includes waiting for a request for this URL or a free slot.
        // OnceCell lets a waiter retry if the initializing future fails or is dropped.
        let initialize = || async {
            let _slot = self.slots.acquire().await.expect("preview semaphore is never closed");
            fetch.await
        };
        let result = tokio::time::timeout(timeout, request.get_or_try_init(initialize))
            .await
            .map_err(|_| "Не удалось получить метаданные за 60 секунд. Попробуйте ещё раз.")??
            .clone();
        self.requests.lock().unwrap().last_success = Some(request);
        Ok(result)
    }
}

pub(super) fn magnet_url(source: &str) -> Result<Url, String> {
    let source = source.trim();
    if source.len() > 16_384 {
        return Err("Magnet-ссылка слишком длинная.".into());
    }
    let mut url = Url::parse(source).map_err(|_| "Некорректная magnet-ссылка.")?;
    if url.scheme() != "magnet" {
        return Err("Введите magnet-ссылку.".into());
    }
    // Frost applies file selection after inspecting metadata. Do not let a query
    // parameter expand arbitrary index ranges inside the engine's parser.
    let mut params = Vec::new();
    for (key, value) in url.query_pairs() {
        match key.as_ref() {
            "xt" if value.get(..9).is_some_and(|prefix| prefix.eq_ignore_ascii_case("urn:btih:")) => {
                if let Ok(hash) = value[9..].to_ascii_uppercase().parse::<librqbit::dht::Id20>() {
                    params.push((key.into_owned(), format!("urn:btih:{}", hash.as_string())));
                }
            }
            "xt" | "so" => {}
            _ => params.push((key.into_owned(), value.into_owned())),
        }
    }
    url.query_pairs_mut().clear().extend_pairs(params);
    if Magnet::parse(url.as_str()).ok().and_then(|magnet| magnet.as_id20()).is_none() {
        return Err("Magnet-ссылка должна содержать идентификатор BitTorrent v1.".into());
    }
    Ok(url)
}

pub(super) async fn resolve_magnet(library: &Library, source: &str) -> Result<MagnetMetadata, String> {
    let url = magnet_url(source)?;
    if library.session.get_dht().is_none() && !url.query_pairs().any(|(key, value)|
        key == "tr" && Url::parse(&value).is_ok_and(|tracker|
            matches!(tracker.scheme(), "http" | "https" | "udp") && tracker.has_host()))
    {
        return Err("DHT недоступна. Используйте magnet-ссылку с трекером HTTP, HTTPS или UDP.".into());
    }
    library.magnet_previews
        .resolve(&url, MAGNET_TIMEOUT, fetch_metadata(library, &url))
        .await
}

async fn fetch_metadata(library: &Library, url: &Url) -> Result<MagnetMetadata, String> {
    let response = library
        .session
        .add_torrent(
            AddTorrent::from_url(url.as_str()),
            Some(AddTorrentOptions { list_only: true, ..Default::default() }),
        )
        .await
        .map_err(|error| format!("Не удалось получить метаданные. {error:#}"))?;
    let metadata = match response {
        AddTorrentResponse::ListOnly(data) => MagnetMetadata {
            bytes: data.torrent_bytes.to_vec(),
            peers: (!data.info.info().private).then_some(data.seen_peers),
        },
        AddTorrentResponse::AlreadyManaged(..) => return Err("Этот торрент уже есть в библиотеке.".into()),
        AddTorrentResponse::Added(..) => return Err("Не удалось получить предпросмотр.".into()),
    };
    if metadata.bytes.len() as u64 > MAX_METADATA {
        return Err("Метаданные торрента превышают 16 МиБ.".into());
    }
    inspect_bytes(&metadata.bytes)?;
    Ok(metadata)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{future::{pending, poll_fn}, pin::pin, task::Poll};
    use tokio::sync::oneshot;

    fn url(hash: char) -> Url {
        magnet_url(&format!("magnet:?xt=urn:btih:{}", hash.to_string().repeat(40))).unwrap()
    }

    fn metadata(value: u8) -> MagnetMetadata {
        MagnetMetadata { bytes: vec![value], peers: None }
    }

    #[test]
    fn shares_the_same_preview_while_resolving_a_different_url() {
        tauri::async_runtime::block_on(async {
            let previews = MagnetPreviews::default();
            let first_url = url('a');
            let second_url = url('b');
            let (send, release) = oneshot::channel();
            let mut first = pin!(previews.resolve(&first_url, MAGNET_TIMEOUT, async {
                release.await.unwrap();
                Ok(metadata(1))
            }));
            assert!(poll_fn(|cx| Poll::Ready(first.as_mut().poll(cx))).await.is_pending());

            let mut same = pin!(previews.resolve(&first_url, MAGNET_TIMEOUT, async {
                panic!("a second lookup started for the same URL");
            }));
            assert!(poll_fn(|cx| Poll::Ready(same.as_mut().poll(cx))).await.is_pending());

            let second = previews.resolve(&second_url, Duration::from_secs(1), async {
                Ok(metadata(2))
            }).await.unwrap();
            assert_eq!(second.bytes, vec![2]);

            send.send(()).unwrap();
            assert_eq!(first.await.unwrap().bytes, vec![1]);
            assert_eq!(same.await.unwrap().bytes, vec![1]);
            let cached = previews.resolve(&first_url, MAGNET_TIMEOUT, async {
                panic!("the last successful preview was not cached");
            }).await.unwrap();
            assert_eq!(cached.bytes, vec![1]);
        });
    }

    #[test]
    fn a_timed_out_preview_can_be_retried() {
        tauri::async_runtime::block_on(async {
            let previews = MagnetPreviews::default();
            let source = url('a');
            let timeout = previews.resolve(&source, Duration::from_millis(5), pending()).await;
            assert!(timeout.is_err());
            assert_eq!(previews.slots.available_permits(), MAX_ACTIVE_PREVIEWS);

            let retried = previews.resolve(&source, MAGNET_TIMEOUT, async {
                Ok(metadata(3))
            }).await.unwrap();
            assert_eq!(retried.bytes, vec![3]);
        });
    }
}
