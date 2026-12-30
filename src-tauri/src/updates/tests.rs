use super::*;
use std::{
    io::{BufRead, BufReader, Write},
    net::TcpListener,
    sync::mpsc,
    thread,
};
use tauri::test::{mock_builder, mock_context, noop_assets};

fn release() -> Release {
    serde_json::from_value(serde_json::json!({
        "tag_name": "v2.0.0", "draft": false, "prerelease": false,
        "assets": [
            { "name": "Frost_2.0.0_x64-setup.exe", "size": 18, "browser_download_url": "https://example.invalid/" },
            { "name": "Frost_2.0.0_x64-setup.exe.sig", "size": 480 }
        ]
    })).unwrap()
}

#[test]
fn accepts_only_new_stable_releases_and_known_asset_names() {
    let mut next = release();
    let current = Version::new(1, 9, 0);
    let package = next.package(&current).unwrap().unwrap();
    assert_eq!(
        package.url,
        format!("{DOWNLOAD}/v2.0.0/Frost_2.0.0_x64-setup.exe")
    );
    assert!(next.package(&Version::new(2, 0, 0)).unwrap().is_none());
    assert!(next.package(&Version::new(2, 1, 0)).unwrap().is_none());
    for tag in ["v2.0.0-rc.1", "v2.0.0+test", "v../2.0.0", "2.0.0"] {
        next.tag_name = tag.into();
        assert!(next.package(&current).is_err());
    }
    let mut next = release();
    next.prerelease = true;
    assert!(next.package(&current).is_err());
    next.prerelease = false;
    next.draft = true;
    assert!(next.package(&current).is_err());
}

#[test]
fn rejects_missing_signatures_and_unexpected_file_sizes() {
    let current = Version::new(1, 0, 0);
    let mut next = release();
    next.assets.pop();
    assert!(matches!(next.package(&current), Err(SIGNATURE_ERROR)));
    for size in [0, 64 * 1024 * 1024 + 1] {
        let mut next = release();
        next.assets[0].size = size;
        assert!(matches!(next.package(&current), Err(DOWNLOAD_ERROR)));
    }
}

fn serve_once(
    respond: impl FnOnce(std::net::TcpStream) + Send + 'static,
) -> (String, thread::JoinHandle<()>) {
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let url = format!("http://{}/installer", listener.local_addr().unwrap());
    let server = thread::spawn(move || {
        let (socket, _) = listener.accept().unwrap();
        socket.set_read_timeout(Some(Duration::from_secs(5))).unwrap();
        let mut reader = BufReader::new(&socket);
        loop {
            let mut line = String::new();
            let bytes_read = reader.read_line(&mut line).unwrap();
            assert!(bytes_read > 0, "request ended before its headers");
            if line == "\r\n" {
                break;
            }
        }
        respond(socket);
    });
    (url, server)
}

#[tokio::test]
async fn rejects_failed_or_partial_release_responses_and_allows_retry() {
    let client = Client::builder().no_proxy().build().unwrap();
    let current = Version::new(1, 0, 0);
    let valid = r#"{"tag_name":"v1.0.0","draft":false,"prerelease":false,"assets":[]}"#;
    for (status, body) in [
        ("302 Found", valid),
        ("206 Partial Content", valid),
        ("403 Forbidden", valid),
        ("503 Service Unavailable", valid),
        ("200 OK", "invalid json"),
        ("200 OK", valid),
    ] {
        let (url, server) = serve_once(move |mut socket| {
            write!(socket, "HTTP/1.1 {status}\r\nConnection: close\r\n\r\n{body}").unwrap();
        });
        let result = latest_package(&client, &url, &current).await;
        server.join().unwrap();
        if status == "200 OK" && body == valid {
            assert!(matches!(result, Ok(None)));
        } else {
            assert_eq!(result.err(), Some(CHECK_ERROR), "{status}");
        }
    }
}

#[tokio::test]
async fn streams_download_progress_before_the_full_package_arrives() {
    let (first_half, wait_for_progress) = mpsc::sync_channel(1);
    let (url, server) = serve_once(move |mut socket| {
        socket
            .write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 8\r\nConnection: close\r\n\r\nFros")
            .unwrap();
        wait_for_progress.recv_timeout(Duration::from_secs(5)).unwrap();
        socket.write_all(b"t QA").unwrap();
    });
    let percentages = std::sync::Arc::new(std::sync::Mutex::new(Vec::new()));
    let observed = percentages.clone();
    let progress = Channel::new(move |message| {
        let percent = message.deserialize::<u32>().unwrap();
        observed.lock().unwrap().push(percent);
        if percent == 50 {
            first_half.send(()).unwrap();
        }
        Ok(())
    });
    let client = Client::builder().no_proxy().build().unwrap();
    let bytes = fetch(&client, &url, 8, Some(&progress)).await.unwrap();
    server.join().unwrap();
    assert_eq!(bytes, b"Frost QA");
    assert_eq!(*percentages.lock().unwrap(), [50, 99]);
}

// Disposable CLI test key and signature for the 18 bytes below. No installer is launched.
#[test]
fn verifies_both_the_payload_and_its_announced_version() {
    const KEY: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IEZGNTRENEM2MzE5NERCRUYKUldUdjI1UXh4dFJVLzdOLy8yb2FjY0NuL1lmSEJnN1pQbTVDME9mVFZMNHlnemRLOEQ0ZnJMNTAK";
    const SIG: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVUdjI1UXh4dFJVLzBjODc4aG13TDN0Q0ZGdjQ0Vnp2My9yRnFuc2VWaEd3dm5SVlVibU1oaW1jcFBHNFJXRTlZbzUyUHBUMHhQMmxXSko4d3dvczdnMUZ1bmUrS2M0WGc0PQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk4NDY2NDg3CWZpbGU6RnJvc3RfMi4wLjBfeDY0LXNldHVwLmV4ZQl2ZXJzaW9uOjIuMC4wCmNGYU5VTmJXd3B0Nk1OUDRpemY2bzFpRnNROW8zdnE1Wnk4WUxqbGhGWWJGcUxieEJXejRaRzVxRGFTalhIMWU3cnY2K29Ua1Y5VzNjSzhQeGRmZkF3PT0K";
    let mut context = mock_context(noop_assets());
    let config: serde_json::Value =
        serde_json::from_str(include_str!("../../tauri.conf.json")).unwrap();
    context
        .config_mut()
        .plugins
        .0
        .insert("updater".into(), config["plugins"]["updater"].clone());
    let app = mock_builder()
        .plugin(tauri_plugin_updater::Builder::new().pubkey(KEY).build())
        .build(context)
        .unwrap();
    let mut pending = Pending {
        package: release()
            .package(&app.package_info().version)
            .unwrap()
            .unwrap(),
        bytes: b"Frost test fixture".to_vec(),
        signature: SIG.into(),
        restart: false,
    };
    let update = pending.update(app.handle()).unwrap();
    update.verify(&pending.bytes).unwrap();
    assert!(update.verify(b"changed").is_err());
    pending.restart = true;
    pending.package.version = Version::new(3, 0, 0);
    assert!(pending
        .update(app.handle())
        .unwrap()
        .verify(&pending.bytes)
        .is_err());
}
