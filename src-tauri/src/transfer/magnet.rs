use super::{metadata::MAX_METADATA, inspect_bytes, Library};
use librqbit::{AddTorrent, AddTorrentOptions, AddTorrentResponse, Magnet};
use std::{net::SocketAddr, time::Duration};
use tauri::Url;

const MAGNET_TIMEOUT: Duration = Duration::from_secs(60);

#[derive(Clone)]
pub(super) struct MagnetMetadata {
    pub(super) bytes: Vec<u8>,
    pub(super) peers: Option<Vec<SocketAddr>>,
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
    let mut cache = library.magnet_preview.lock().await;
    if let Some((cached_url, metadata)) = cache.as_ref() {
        if *cached_url == url {
            return Ok(metadata.clone());
        }
    }
    let task = library.session.add_torrent(
        AddTorrent::from_url(url.as_str()),
        Some(AddTorrentOptions { list_only: true, ..Default::default() }),
    );
    let response = tokio::time::timeout(MAGNET_TIMEOUT, task).await
        .map_err(|_| "Не удалось получить метаданные за 60 секунд. Попробуйте ещё раз.")?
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
    *cache = Some((url, metadata.clone()));
    Ok(metadata)
}
