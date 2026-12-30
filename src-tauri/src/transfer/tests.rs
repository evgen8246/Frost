use super::{magnet_url, parse_id, selected_indices, valid_component, Library, TorrentFile};

pub(super) fn check_add_checkpoint(library: &Library, checkpoint: &str) {
    let state = std::env::var_os("FROST_TEST_ADD_STATE");
    let stage = std::env::var("FROST_TEST_ADD_CHECKPOINT");
    if state.as_deref() == Some(library.state.as_os_str())
        && stage.is_ok_and(|stage| stage == checkpoint)
    {
        std::process::exit(66);
    }
}

#[test]
fn restarts_at_add_persistence_boundaries() {
    let bytes = b"d4:infod6:lengthi3e4:name3:abc12:piece lengthi16384e6:pieces20:xxxxxxxxxxxxxxxxxxxxee";
    if let Some(state) = std::env::var_os("FROST_TEST_ADD_STATE").map(std::path::PathBuf::from) {
        let output = state.parent().unwrap().join("downloads");
        tauri::async_runtime::block_on(async {
            let library = Library::new(output, state).await.unwrap();
            super::add_bytes(&library, bytes.to_vec(), None, None, None, None).await.unwrap();
        });
        panic!("the child must exit before scheduling the new torrent");
    }

    let nonce = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
    let root = std::env::temp_dir().join(format!("frost-add-checkpoints-{nonce}"));
    for (checkpoint, expected_count) in [("queue", 0), ("session", 1)] {
        let state = root.join(checkpoint).join("state");
        let output = root.join(checkpoint).join("downloads");
        let child = std::process::Command::new(std::env::current_exe().unwrap())
            .args(["--exact", "transfer::tests::restarts_at_add_persistence_boundaries"])
            .env("FROST_TEST_ADD_STATE", &state)
            .env("FROST_TEST_ADD_CHECKPOINT", checkpoint)
            .output().unwrap();
        assert_eq!(child.status.code(), Some(66), "{}", String::from_utf8_lossy(&child.stderr));
        tauri::async_runtime::block_on(async {
            let library = Library::new(output, state).await.unwrap();
            assert_eq!(library.rows().len(), expected_count, "{checkpoint}");
            {
                let store = library.store.lock().unwrap();
                assert_eq!(store.entries.len(), expected_count, "{checkpoint}");
                assert!(store.entries.iter().all(|entry| !entry.paused));
            }
            library.stop().await;
        });
    }
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn failed_session_add_does_not_reappear_on_the_next_save() {
    let nonce = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
    let root = std::env::temp_dir().join(format!("frost-add-rollback-{nonce}"));
    let output = root.join("downloads");
    let state = root.join("state");
    tauri::async_runtime::block_on(async {
        let library = Library::new(output.clone(), state.clone()).await.unwrap();
        let bytes = b"d4:infod6:lengthi3e4:name3:abc12:piece lengthi16384e6:pieces20:xxxxxxxxxxxxxxxxxxxxee";
        let failed_id = super::inspect_bytes(bytes).unwrap().id;
        let hash = parse_id(&failed_id).unwrap();
        let blocked_marker = state.join(format!("{failed_id}.adding"));
        std::fs::create_dir(&blocked_marker).unwrap();
        assert!(super::add_bytes(&library, bytes.to_vec(), None, None, None, None).await.is_err());
        assert!(library.store.lock().unwrap().entries.is_empty());
        assert!(!output.exists());
        std::fs::remove_dir(&blocked_marker).unwrap();

        let unavailable = root.join("unavailable");
        assert!(super::add_bytes(&library, bytes.to_vec(), Some(unavailable.clone()), None, None, None)
            .await.is_err());
        assert!(!blocked_marker.exists());
        assert!(!unavailable.exists());

        let blocked_metadata = state.join(format!("{hash:?}.torrent.tmp"));
        std::fs::create_dir(&blocked_metadata).unwrap();
        assert!(super::add_bytes(&library, bytes.to_vec(), None, None, None, None).await.is_err());
        assert!(library.rows().is_empty());
        std::fs::remove_dir(&blocked_metadata).unwrap();

        let blocked = state.join("session.json.tmp");
        std::fs::create_dir(&blocked).unwrap();

        let error = super::add_bytes(&library, bytes.to_vec(), None, None, None, None)
            .await
            .err()
            .expect("adding with a blocked session file must fail");
        assert!(library.store.lock().unwrap().entries.is_empty());
        assert!(library.rows().is_empty());
        assert!(error.contains("Не удалось добавить торрент"));
        assert!(std::fs::read_dir(&output).unwrap().next().is_none());

        std::fs::remove_dir(&blocked).unwrap();
        let other = b"d4:infod6:lengthi3e4:name3:def12:piece lengthi16384e6:pieces20:xxxxxxxxxxxxxxxxxxxxee";
        super::add_bytes(&library, other.to_vec(), None, None, None, None).await.unwrap();
        let saved = std::fs::read_to_string(state.join("session.json")).unwrap();
        assert!(!saved.contains(&failed_id));
        assert!(super::add_bytes(&library, bytes.to_vec(), None, None, None, None).await.is_ok());
        library.stop().await;
    });
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn magnet_keeps_the_tracker_and_ignores_untrusted_file_ranges() {
    let id = "0123456789012345678901234567890123456789";
    let source = format!("magnet:?xt=urn:btih:{id}&tr=http%3A%2F%2F127.0.0.1%2Fannounce&so=0-18446744073709551615");
    let parsed = magnet_url(&source).unwrap();
    assert!(parsed.query_pairs().any(|(key, value)| key == "tr" && value == "http://127.0.0.1/announce"));
    assert!(!parsed.query_pairs().any(|(key, _)| key == "so"));
    assert!(magnet_url(&format!("magnet:?xt=urn:btih:{id}")).is_ok());
    let hybrid = magnet_url(&format!("MAGNET:?xt=urn:other:ignored&xt=URN:BTIH:{id}")).unwrap();
    assert_eq!(hybrid.query_pairs().filter(|(key, _)| key == "xt").count(), 1);
    assert!(magnet_url("magnet:?xt=urn:btih:bad").is_err());
    assert!(magnet_url("magnet:?dn=trackerless").is_err());
    assert!(magnet_url("https://example.com/torrent").is_err());
}

#[test]
fn selects_engine_indices_even_when_padding_is_hidden() {
    let files = [
        TorrentFile { index: 0, path: "a.bin".into(), size_bytes: 1, downloaded_bytes: 0, selected: true },
        TorrentFile { index: 2, path: "b.bin".into(), size_bytes: 2, downloaded_bytes: 0, selected: true },
    ];
    assert_eq!(selected_indices(&files, None).unwrap(), [0, 2]);
    assert_eq!(selected_indices(&files, Some(vec![2, 2])).unwrap(), [2]);
    assert!(selected_indices(&files, Some(vec![])).unwrap().is_empty());
    assert!(selected_indices(&files, Some(vec![1])).is_err());
}

#[test]
fn file_selection_is_reported_persisted_and_restored_after_a_save_error() {
    let nonce = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    let root = std::env::temp_dir().join(format!("frost-selection-{}-{nonce}", std::process::id()));
    let state = root.join("state");
    let output = root.join("downloads");
    tauri::async_runtime::block_on(async {
        let library = Library::new(output.clone(), state.clone()).await.unwrap();
        assert!(!output.exists());
        let bytes = b"d4:infod5:filesld6:lengthi16384e4:pathl1:aeed6:lengthi16384e4:pathl1:beee4:name5:group12:piece lengthi16384e6:pieces40:xxxxxxxxxxxxxxxxxxxxyyyyyyyyyyyyyyyyyyyyee";
        let torrent = super::add_bytes(&library, bytes.to_vec(), None, Some(vec![0]), None, None)
            .await
            .unwrap();
        let handle = library.torrent_handle(&torrent.id).unwrap();
        handle.wait_until_initialized().await.unwrap();
        library.set_paused(Some(std::slice::from_ref(&torrent.id)), true).await.unwrap();

        assert!(handle.output_folder().join("a").exists());
        assert!(!handle.output_folder().join("b").exists());
        library.set_selection(&torrent.id, vec![]).await.unwrap();
        assert_eq!(handle.only_files(), Some(vec![]));
        library.set_selection(&torrent.id, vec![0]).await.unwrap();
        assert!(library.set_selection(&torrent.id, vec![2]).await.is_err());
        let blocked_save = state.join("session.json.tmp");
        std::fs::create_dir(&blocked_save).unwrap();
        assert!(library.set_selection(&torrent.id, vec![1]).await.is_err());
        assert_eq!(handle.only_files(), Some(vec![0]));
        std::fs::remove_dir(blocked_save).unwrap();

        assert_eq!(library.set_selection(&torrent.id, vec![1, 1]).await.unwrap(), None);
        let details = library.details(&torrent.id).await.unwrap();
        assert_eq!(details.torrent.status, "paused");
        assert_eq!(details.download_dir, handle.output_folder());
        assert!(!details.files[0].selected);
        assert!(details.files[1].selected);
        let snapshot = serde_json::to_value(library.try_snapshot().unwrap()).unwrap();
        assert_eq!(snapshot["torrents"][0]["id"], torrent.id);
        assert_eq!(snapshot["stats"]["activeDownloads"], 0);
        library.stop().await;
        drop(handle);
        drop(library);

        let reopened = Library::new(output, state).await.unwrap();
        let details = reopened.details(&torrent.id).await.unwrap();
        assert!(!details.files[0].selected);
        assert!(details.files[1].selected);
        reopened.stop().await;
    });
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn profile_can_be_reopened_after_its_owner_exits() {
    let nonce = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
    let root = std::env::temp_dir().join(format!("frost-profile-{}-{nonce}", std::process::id()));
    let output = root.join("downloads");
    let state = root.join("state");
    tauri::async_runtime::block_on(async {
        let prepared = super::PreparedProfile::read(output.clone(), state.clone()).unwrap();
        assert!(!state.join("frost.sqlite3").exists());
        assert!(super::PreparedProfile::read(output.clone(), state.clone()).is_err());
        let first = Library::from_profile(prepared).await.unwrap();
        assert!(Library::new(output.clone(), state.clone()).await.is_err());
        first.stop().await;
        assert!(first.set_all_paused(false).await.is_err());
        first.tick_queue().await.unwrap();
        drop(first);
        let hash = "0123456789abcdef0123456789abcdef01234567";
        let interrupted = [
            "session.json.tmp".to_owned(),
            "session-queue-123.tmp".to_owned(),
            format!("{hash}.torrent.tmp"),
            format!("{hash}.bitv.tmp"),
            format!("{hash}.recheck.tmp"),
            format!("{hash}-123.cleanup.tmp"),
        ];
        for name in &interrupted {
            std::fs::write(state.join(name), b"incomplete").unwrap();
        }
        let unrelated = state.join("notes.tmp");
        std::fs::write(&unrelated, b"keep").unwrap();
        let second = Library::new(output.clone(), state.clone()).await.unwrap();
        assert!(interrupted.iter().all(|name| !state.join(name).exists()));
        assert_eq!(std::fs::read(&unrelated).unwrap(), b"keep");
        std::fs::remove_file(unrelated).unwrap();
        second.stop().await;
    });
    std::fs::remove_file(state.join("frost.sqlite3")).unwrap();
    std::fs::remove_file(state.join("session.lock")).unwrap();
    assert!(!output.exists());
    std::fs::remove_dir(state).unwrap();
    std::fs::remove_dir(root).unwrap();
}

#[test]
fn starts_with_a_backup_of_an_unreadable_engine_session() {
    let nonce = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
    let root = std::env::temp_dir().join(format!("frost-corrupt-{}-{nonce}", std::process::id()));
    let state = root.join("state");
    std::fs::create_dir_all(&state).unwrap();
    let broken = [0; 478];
    std::fs::write(state.join("session.json"), broken).unwrap();
    tauri::async_runtime::block_on(async {
        let library = Library::new(root.join("downloads"), state.clone()).await.unwrap();
        let warning = library.network_warning.as_deref().unwrap();
        let backup = warning.rsplit_once("Копия сессии: ").unwrap().1;
        assert_eq!(std::fs::read(backup).unwrap(), broken);
        library.stop().await;
    });
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn bulk_controls_include_checking_torrents_and_are_idempotent() {
    let nonce = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
    let root = std::env::temp_dir().join(format!("frost-bulk-{}-{nonce}", std::process::id()));
    tauri::async_runtime::block_on(async {
        let library = Library::new(root.join("downloads"), root.join("state")).await.unwrap();
        library.set_all_paused(true).await.unwrap();
        let mut ids = Vec::new();
        for name in ["one", "two"] {
            let metadata = format!("d4:infod6:lengthi3e4:name3:{name}12:piece lengthi16384e6:pieces20:xxxxxxxxxxxxxxxxxxxxee");
            let transfer = super::add_bytes(&library, metadata.into_bytes(), None, None, None, None).await.unwrap();
            ids.push(super::parse_id(&transfer.id).unwrap());
        }
        for id in &ids { library.session.get((*id).into()).unwrap().wait_until_initialized().await.unwrap(); }
        let first = ids[0].as_string();
        let second = ids[1].as_string();
        library.set_paused(Some(&[first.clone(), first.to_uppercase()]), true).await.unwrap();
        assert_eq!(library.active_downloads(), 1);
        library.set_paused(Some(&[]), true).await.unwrap();
        assert!(library.set_paused(Some(&[second.clone(), "invalid".into()]), true).await.is_err());
        assert_eq!(library.active_downloads(), 1);
        let result = library.set_paused(Some(&[second.clone(), "0".repeat(40)]), true).await;
        assert_eq!(result.unwrap_err(), "Торрент не найден.");
        assert_eq!(library.active_downloads(), 0);
        library.set_paused(Some(&[first, second]), false).await.unwrap();
        assert_eq!(library.active_downloads(), 2);
        for pause in [true, true, false, false] {
            library.set_all_paused(pause).await.unwrap();
            assert_eq!(library.active_downloads(), if pause { 0 } else { 2 });
            if pause {
                let rows = library.rows();
                assert_eq!(rows.len(), 2);
                for row in rows {
                    assert_eq!((row.download_bps, row.upload_bps, row.eta_seconds), (0, 0, None));
                }
            }
            for id in &ids {
                let handle = library.session.get((*id).into()).unwrap();
                assert_eq!(matches!(handle.stats().state, librqbit::TorrentStatsState::Paused), pause);
            }
        }
        library.stop().await;
    });
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn parses_hex_infohash_and_rejects_other_identifiers() {
    let id = "AB0123456789AB0123456789AB0123456789AB01";
    assert_eq!(parse_id(id).unwrap().as_string(), id.to_ascii_lowercase());
    for invalid in ["12", "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567",
        "gb0123456789ab0123456789ab0123456789ab01",
        " ab0123456789ab0123456789ab0123456789ab0"] {
        assert!(parse_id(invalid).is_err(), "{invalid:?}");
    }
}

#[test]
fn rejects_ambiguous_and_reserved_windows_components() {
    for name in ["", ".", "..", "a/b", "a\\b", "D:out", "file:stream", "trail.", "trail ",
        "nUl.txt", "cOn .txt", "LPT¹.dat", "COM9", "a\0b"] {
        assert!(!valid_component(name), "{name:?}");
    }
}

#[test]
fn distinguishes_files_with_and_without_a_leading_bom() {
    let bom_name = "\u{feff}file.bin";
    let bytes = format!(
        "d4:infod5:filesld6:lengthi1e4:pathl8:file.bineed6:lengthi1e4:pathl{}:{bom_name}eee4:name5:group12:piece lengthi16384e6:pieces20:xxxxxxxxxxxxxxxxxxxxee",
        bom_name.len(),
    );
    let preview = super::inspect_bytes(bytes.as_bytes()).unwrap();
    assert_eq!(preview.files[0].path, "file.bin");
    assert_eq!(preview.files[1].path, bom_name);
}

#[test]
fn accepts_normal_unicode_and_numbered_filenames() {
    for name in ["ubuntu.iso", "данные.bin", "LPT10.dat", "NUL-view.txt", ".hidden"] {
        assert!(valid_component(name), "{name:?}");
    }
}

#[test]
fn details_include_per_file_downloaded_bytes() {
    let nonce = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
    let root = std::env::temp_dir().join(format!("frost-file-progress-{}-{nonce}", std::process::id()));
    tauri::async_runtime::block_on(async {
        let library = Library::new(root.join("downloads"), root.join("state")).await.unwrap();
        let metadata = b"d4:infod5:filesld6:lengthi5e4:pathl5:a.bineed6:lengthi7e4:pathl5:b.bineee4:name5:group12:piece lengthi16384e6:pieces20:xxxxxxxxxxxxxxxxxxxxee";
        let transfer = super::add_bytes(&library, metadata.to_vec(), None, Some(vec![0]), None, None).await.unwrap();
        let id = super::parse_id(&transfer.id).unwrap();
        let handle = library.session.get(id.into()).unwrap();
        handle.wait_until_initialized().await.unwrap();
        let full = handle.stats();
        let summary = handle.summary_stats();
        assert_eq!(full.file_progress.len(), 2);
        assert!(summary.file_progress.is_empty());
        assert_eq!(summary.total_bytes, full.total_bytes);
        assert_eq!(summary.progress_bytes, full.progress_bytes);
        let details = library.details(&transfer.id).await.unwrap();
        assert_eq!(details.files.len(), 2);
        assert_eq!(details.files[0].downloaded_bytes, 0);
        assert_eq!(details.files[1].downloaded_bytes, 0);
        assert!(details.files[0].selected);
        assert!(!details.files[1].selected);
        library.stop().await;
    });
    std::fs::remove_dir_all(root).unwrap();
}
