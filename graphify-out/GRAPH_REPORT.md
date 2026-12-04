# Graph Report - Frost-main  (2026-12-04)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 3308 nodes · 8134 edges · 154 communities (107 shown, 47 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 175 edges (avg confidence: 0.78)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ac47d793`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- mse/mod.rs
- desktop.rs
- torrent_metainfo.rs
- path
- ValidPieceIndex
- live/mod.rs
- BitV
- react
- transfer.rs
- api-types.ts
- ActionBar.tsx
- Limits
- piece_tracker.rs
- super
- ManagedTorrent
- ManagedTorrentShared
- TorrentIdOrHash
- ip_ranges.rs
- peer_connection.rs
- TorrentListItem
- session.rs
- ChunkTracker
- TorrentStateLive
- webui/package.json
- TorrentStorage
- Error
- ApiError
- torrents.rs
- Session
- librqbit/src/lib.rs
- write_through_cache.rs
- payload.rs
- StreamConnector
- opened_file.rs
- PeerHandler
- window.smoke.mjs
- hash_id.rs
- queue.rs
- read_buf.rs
- http_api/mod.rs
- peer_info_reader/mod.rs
- actions.rs
- with
- FileListInput.tsx
- create_torrent_file.rs
- api.rs
- package.json
- upnp_server_adapter.rs
- swarm.mjs
- Error
- torrent_state/streaming.rs
- tauri.conf.json
- dh768.rs
- startup_notifications.smoke.mjs
- PeerState
- steps
- session_persistence/mod.rs
- simulate_traffic.rs
- transfers.ts
- JsonSessionPersistenceStore
- CompactSerialize
- LivePeerState
- Peer
- App.tsx
- compact_ip.rs
- slow.rs
- Magnet
- Settings
- AsyncReadVectored
- dht_utils.rs
- SpeedEstimator
- locale.ts
- Ipv4Addr
- .watch_folder
- stream_connect.rs
- Id20
- pex.smoke.mjs
- peers/mod.rs
- PeerStates
- listen.rs
- peer/stats/atomic.rs
- appearance.smoke.mjs
- .as_ref
- other.rs
- merge_streams
- Url
- CompactListInBuffer<Buf, T>
- e2e.rs
- @tauri-apps/api
- App
- T
- compilerOptions
- compilerOptions
- AsyncWrite
- SessionStatsSnapshot
- tracing_subscriber_config_utils.rs
- result
- DetailPane.tsx
- spawn_with_cancel
- MseMode
- dependencies
- Box<U>
- e2e_another_local_client.rs
- .task_manage_incoming_peer
- peer/stats/snapshot.rs
- pathbuf
- vectored_traits.rs
- playlist.rs
- BlockingSpawner
- TimingStorage<U>
- .on_extended_handshake
- e2e_padded_files.rs
- AzureusStyleKind
- RqbitWebUI
- handlers/streaming.rs
- SocketAddr
- file_selection_is_reported_persisted_and_restored_after_a_save_error
- DropChecks
- .spawn
- TimedExistence
- LogLine.tsx
- configure.rs
- LiveStats
- Writer
- librqbit/src/error.rs
- TestPeerMetadata
- scripts
- modal-context.tsx
- tray-menu.ps1
- librqbit
- stat_gen.rs
- FileDetailsExt<'_, BufType>

## God Nodes (most connected - your core abstractions)
1. `Session` - 77 edges
2. `ValidPieceIndex` - 72 edges
3. `TorrentStateLive` - 70 edges
4. `TorrentIdOrHash` - 68 edges
5. `ManagedTorrentShared` - 55 edges
6. `TorrentMetadata` - 54 edges
7. `Id20` - 54 edges
8. `Lengths` - 52 edges
9. `react` - 51 edges
10. `TorrentStorage` - 44 edges

## Surprising Connections (you probably didn't know these)
- `react@^19` --declares--> `react`  [EXTRACTED]
  src-tauri/vendor/librqbit/webui/package.json → package.json
- `zustand@^5` --declares--> `zustand`  [EXTRACTED]
  src-tauri/vendor/librqbit/webui/package.json → package.json
- `vite@^7` --declares--> `vite`  [EXTRACTED]
  src-tauri/vendor/librqbit/webui/package.json → package.json
- `@vitejs/plugin-react@^5` --declares--> `@vitejs/plugin-react`  [EXTRACTED]
  src-tauri/vendor/librqbit/webui/package.json → package.json
- `h_torrent_action_update_only_files()` --references--> `Json`  [INFERRED]
  src-tauri/vendor/librqbit/src/http_api/handlers/torrents.rs → src-tauri/vendor/librqbit/src/session.rs

## Import Cycles
- 1-file cycle: `src-tauri/src/desktop.rs -> src-tauri/src/desktop.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/chunk_tracker.rs -> src-tauri/vendor/librqbit/src/chunk_tracker.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/file_info.rs -> src-tauri/vendor/librqbit/src/file_info.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/read_buf.rs -> src-tauri/vendor/librqbit/src/read_buf.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/session.rs -> src-tauri/vendor/librqbit/src/session.rs`
- 1-file cycle: `src-tauri/src/transfer.rs -> src-tauri/src/transfer.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/storage/mod.rs -> src-tauri/vendor/librqbit/src/storage/mod.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/upnp_server_adapter.rs -> src-tauri/vendor/librqbit/src/upnp_server_adapter.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/storage/filesystem/opened_file.rs -> src-tauri/vendor/librqbit/src/storage/filesystem/opened_file.rs`
- 1-file cycle: `src-tauri/vendor/librqbit-core/src/compact_ip.rs -> src-tauri/vendor/librqbit-core/src/compact_ip.rs`
- 1-file cycle: `src-tauri/vendor/librqbit-core/src/magnet.rs -> src-tauri/vendor/librqbit-core/src/magnet.rs`
- 1-file cycle: `src-tauri/vendor/librqbit-core/src/peer_id.rs -> src-tauri/vendor/librqbit-core/src/peer_id.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/torrent_state/utils.rs -> src-tauri/vendor/librqbit/src/torrent_state/utils.rs`
- 1-file cycle: `src-tauri/src/main.rs -> src-tauri/src/main.rs`
- 2-file cycle: `src-tauri/vendor/librqbit/webui/src/components/modal/AlertModal.tsx -> src-tauri/vendor/librqbit/webui/src/rqbit-web.tsx -> src-tauri/vendor/librqbit/webui/src/components/modal/AlertModal.tsx`
- 2-file cycle: `src-tauri/vendor/librqbit/webui/src/components/compact/TableHeader.tsx -> src-tauri/vendor/librqbit/webui/src/components/compact/TorrentTable.tsx -> src-tauri/vendor/librqbit/webui/src/components/compact/TableHeader.tsx`
- 2-file cycle: `src-tauri/vendor/librqbit/src/session.rs -> src-tauri/vendor/librqbit/src/torrent_state/live/mod.rs -> src-tauri/vendor/librqbit/src/session.rs`
- 2-file cycle: `src-tauri/vendor/librqbit/src/api.rs -> src-tauri/vendor/librqbit/src/api_error.rs -> src-tauri/vendor/librqbit/src/api.rs`
- 2-file cycle: `src-tauri/vendor/librqbit/src/torrent_state/mod.rs -> src-tauri/vendor/librqbit/src/torrent_state/streaming.rs -> src-tauri/vendor/librqbit/src/torrent_state/mod.rs`
- 2-file cycle: `src-tauri/vendor/librqbit/src/torrent_state/live/peer/mod.rs -> src-tauri/vendor/librqbit/src/torrent_state/live/peers/mod.rs -> src-tauri/vendor/librqbit/src/torrent_state/live/peer/mod.rs`

## Communities (154 total, 47 thin omitted)

### Community 0 - "mse/mod.rs"
Cohesion: 0.05
Nodes (47): BT_HANDSHAKE_LEN, BT_PROTOCOL_PREFIX, CRYPTO_RC4, derive_keys(), incoming(), IncomingOutcome, Encrypted, Plaintext (+39 more)

### Community 1 - "desktop.rs"
Cohesion: 0.05
Nodes (41): menu_for(), on_exit_requested(), opacity_and_system_preference_must_both_allow_acrylic(), process_id_is_only_exposed_in_a_qa_build(), qa_process_id(), qa_tray_action(), report(), run_tray_action() (+33 more)

### Community 2 - "torrent_metainfo.rs"
Cohesion: 0.06
Nodes (30): bdict(), bint(), bstr(), FileDetails, FileDetails<'_, BufType>, FileDetailsExt, FileIteratorName, FileIteratorName<'a, BufType> (+22 more)

### Community 3 - "path"
Cohesion: 0.05
Nodes (16): CustomStorageFactory, dummy_mmap(), MmapFilesystemStorage, MmapFilesystemStorageFactory, OpenedMmap, FilesystemStorage, FilesystemStorageFactory, SlowStorageFactory<U> (+8 more)

### Community 4 - "ValidPieceIndex"
Cohesion: 0.06
Nodes (18): CHUNK_SIZE, ChunkInfo, CurrentPiece, last_element_size(), Lengths, make_lengths(), PieceInfo, test_chunk_infos() (+10 more)

### Community 5 - "live/mod.rs"
Cohesion: 0.06
Nodes (12): main(), run_cmd(), MAGNET_LINK, debug_server(), spawn_debug_server(), MAX_FASTRESUME_CHECKS, TorrentStateInitializing, DEFAULT_PEER_REQUEST_WINDOW (+4 more)

### Community 6 - "BitV"
Cohesion: 0.06
Nodes (10): BitBox<u8, Msb0>, BitfieldFile, BitV, Box<dyn BitV>, DiskBackedBitV, DiskFlushRequest, older_background_snapshot_cannot_overwrite_synchronous_flush(), PgBitfield (+2 more)

### Community 7 - "react"
Cohesion: 0.14
Nodes (37): react, Button(), FileInput(), MagnetInput(), UploadButton(), ConfigModal(), ConfigModalProps, formatLimitHelp() (+29 more)

### Community 8 - "transfer.rs"
Cohesion: 0.08
Nodes (38): add_magnet(), add_torrent(), bytes_per_second(), Details, estimates_handle_unknown_values_and_round_eta_up(), get_session_stats(), get_torrent_details(), inspect_bytes() (+30 more)

### Community 9 - "api-types.ts"
Cohesion: 0.06
Nodes (53): AddTorrentOptions, AddTorrentResponse, AggregatePeerStats, ConnectionKind, ConnectionStats, ConnectionStatSingle, ConnectionStatsPerFamily, Duration (+45 more)

### Community 10 - "ActionBar.tsx"
Cohesion: 0.11
Nodes (39): lodash.debounce, react-virtuoso, CardLayout(), ActionBar(), ActionBarProps, CompactLayout(), DetailPane(), TableHeader() (+31 more)

### Community 11 - "Limits"
Cohesion: 0.06
Nodes (9): ApiRoot, check_response(), json_response(), InitialPeers, OnlyFiles, TorrentAddQueryParams, Limit, Limits (+1 more)

### Community 12 - "piece_tracker.rs"
Cohesion: 0.11
Nodes (26): ChunkMarkingResult, Completed, NotCompleted, PreviouslyCompleted, AcquireRequest, AcquireResult, NoneAvailable, Reserved (+18 more)

### Community 13 - "super"
Cohesion: 0.07
Nodes (22): command(), enabled(), exact_path_and_background_argument_are_registered_separately(), key_name(), profile_hash(), qa_keys_are_deterministic_and_distinct(), read(), registry_error() (+14 more)

### Community 14 - "ManagedTorrent"
Cohesion: 0.07
Nodes (10): ManagedTorrent, ManagedTorrentLocked, ManagedTorrentState, Error, Initializing, Live, None, Paused (+2 more)

### Community 15 - "ManagedTorrentShared"
Cohesion: 0.07
Nodes (4): CustomStorage, WriteThroughCacheStorage<U>, ManagedTorrentShared, TorrentMetadata

### Community 16 - "TorrentIdOrHash"
Cohesion: 0.11
Nodes (7): Api, EmptyJsonResponse, Result, TorrentIdOrHash, Hash, BitVFactory, NonPersistentBitVFactory

### Community 17 - "ip_ranges.rs"
Cohesion: 0.08
Nodes (14): interval_tree(), IntervalTreeWithSize, IpRange, V4, V6, IpRanges, LIST, parse_ip_range() (+6 more)

### Community 18 - "peer_connection.rs"
Cohesion: 0.09
Nodes (11): disabled_skips_mse_and_uses_single_connection(), forced_mse_failure_returns_error_without_redial(), fresh_redial_fallback_uses_a_new_stream(), ManagePeerArgs, PeerConnectionHandler, WriterRequest, Disconnect, Message (+3 more)

### Community 19 - "TorrentListItem"
Cohesion: 0.11
Nodes (32): PeerStats, PeerStatsSnapshot, STATE_INITIALIZING, STATE_PAUSED, TorrentListItem, PlaylistLink(), CompactLayoutProps, LV() (+24 more)

### Community 20 - "session.rs"
Cohesion: 0.08
Nodes (15): AddTorrentOptions, AddTorrentResponse, Added, AlreadyManaged, ListOnly, compute_only_files(), compute_only_files_regex(), is_bare_info_hash() (+7 more)

### Community 21 - "ChunkTracker"
Cohesion: 0.09
Nodes (14): BoxBitV, ChunkTracker, compute_chunk_have_status(), compute_queued_pieces(), compute_queued_pieces_unchecked(), compute_selected_pieces(), HaveNeededSelected, test_a_piece_queued_during_its_hash_check_is_dequeued_when_it_passes() (+6 more)

### Community 22 - "TorrentStateLive"
Cohesion: 0.09
Nodes (4): TorrentStateLive, TorrentStateLocked, AtomicStats, timeit()

### Community 23 - "webui/package.json"
Cohesion: 0.08
Nodes (37): devDependencies, autoprefixer@^10.4.20, tailwindcss@^3.4.17, @types/react@^19.1.0, @types/react-dom@^19.1.0, typescript@~5.8.3, vite@^6.3.5, @vitejs/plugin-react@^4.4.0 (+29 more)

### Community 24 - "TorrentStorage"
Cohesion: 0.09
Nodes (10): ValidatedTorrentMetaV1Info, FileOps, FileOps<'a>, update_hash_from_file(), remove_files_and_dirs(), InMemoryExampleStorage, InMemoryExampleStorageFactory, InMemoryPiece (+2 more)

### Community 25 - "Error"
Cohesion: 0.05
Nodes (37): Error, Anyhow, BugInvalidPeerState, BugPeerNotFound, BugReadBufMakeContiguous, ChunkTrackerEmpty, Connect, ConnectDisabled (+29 more)

### Community 26 - "ApiError"
Cohesion: 0.11
Nodes (13): ApiError, ApiErrorKind, DhtDisabled, OtherAnyhow, OtherCore, OtherError, Text, TorrentNotFound (+5 more)

### Community 27 - "torrents.rs"
Cohesion: 0.15
Nodes (26): ApiTorrentListOpts, ApiState, AddPeersResult, CreateTorrentOutput, Magnet, Torrent, h_add_peers(), h_create_torrent() (+18 more)

### Community 28 - "Session"
Cohesion: 0.11
Nodes (8): PeerRxTorrentInfo, ResolveMagnetResult, Session, SessionDatabase, TorrentId, ManagedTorrentHandle, spawn_peer_adder(), PeerStream

### Community 29 - "librqbit/src/lib.rs"
Cohesion: 0.07
Nodes (10): get_configuration_directory(), get_configuration_directory_linux(), aframe!, DhtSessionConfig, SessionOptions, SessionPersistenceConfig, Json, Postgres (+2 more)

### Community 30 - "write_through_cache.rs"
Cohesion: 0.08
Nodes (13): test_the_defaulted_methods_reach_the_underlying_storage(), TimingStorage, TimingStorageFactory, test_the_defaulted_methods_reach_the_underlying_storage(), WriteThroughCacheStorage, WriteThroughCacheStorageFactory, test_the_defaulted_methods_survive_boxing(), assert_forwards_defaults() (+5 more)

### Community 31 - "payload.rs"
Cohesion: 0.07
Nodes (9): accepts_normal_unicode_and_numbered_filenames(), is_regular_directory(), message(), deletion_preserves_unlisted_files_and_rejects_shared_files_before_removing_any(), deletion_prunes_empty_subdirectories_and_root_folder(), Payload, rejects_ambiguous_and_reserved_windows_components(), reserve_output() (+1 more)

### Community 32 - "StreamConnector"
Cohesion: 0.12
Nodes (10): with_timeout(), accept_with_handshake(), ConnectionKind, Socks, Tcp, Utp, OutgoingHandshake, StreamConnector (+2 more)

### Community 33 - "opened_file.rs"
Cohesion: 0.11
Nodes (10): check_pwrite_all_vectored(), File, OpenedFile, OpenedFileLocked, OurFileExt, pwrite_all_unvectored(), test_pwrite_all_unvectored_past_2gib(), test_pwrite_all_vectored() (+2 more)

### Community 35 - "window.smoke.mjs"
Cohesion: 0.18
Nodes (30): startSwarm(), binary, clickButton(), command(), execute(), getProcessId(), isMaximized(), openSession() (+22 more)

### Community 36 - "hash_id.rs"
Cohesion: 0.09
Nodes (6): Id, Id<N>, test_clone_to_owned_id20(), test_clone_to_owned_id32(), test_id32_truncate_for_dht_uses_first_20_bytes(), test_set_bit_range()

### Community 37 - "queue.rs"
Cohesion: 0.13
Nodes (22): Entry, in_queue(), migrate(), move_torrent(), moving_down_uses_the_current_neighbor_after_a_torrent_finishes(), only_queue_members_get_a_position_and_it_matches_move_torrent(), profile_from_a_newer_schema_is_refused_and_unversioned_is_adopted(), QueueDirection (+14 more)

### Community 38 - "read_buf.rs"
Cohesion: 0.12
Nodes (15): BUFLEN, can_read_long_metainfo_correctly(), handshake_cut_short_is_an_error(), handshake_split_across_reads_is_reassembled(), advance!, as_slices!, read_handshake_written_as(), ReadBuf (+7 more)

### Community 39 - "http_api/mod.rs"
Cohesion: 0.09
Nodes (6): h_api_root(), make_api_router(), HttpApi, HttpApiOptions, simple_basic_auth(), make_webui_router()

### Community 40 - "peer_info_reader/mod.rs"
Cohesion: 0.10
Nodes (4): Handler, HandlerLocked, read_metainfo_from_peer(), TorrentAndInfoBytes

### Community 41 - "actions.rs"
Cohesion: 0.15
Nodes (11): a_long_recheck_does_not_hold_the_queue_lock(), Library, output(), Recheck, recheck_reads_disk_and_preserves_a_paused_selection(), remove_can_be_retried_after_a_session_write_failure_and_survives_restart(), remove_clears_recheck_error_even_without_journal(), require_ready() (+3 more)

### Community 42 - "with"
Cohesion: 0.08
Nodes (30): env, if, runs-on, steps, timeout-minutes, CARGO_PROFILE_DEV_DEBUG, jobs, build (+22 more)

### Community 43 - "FileListInput.tsx"
Cohesion: 0.14
Nodes (21): react-icons, ErrorDetails, IconButton(), PlaylistButtonProps, PlaylistIconButton(), PlaylistTextButton(), usePlaylistClipboard(), TorrentActions() (+13 more)

### Community 44 - "create_torrent_file.rs"
Cohesion: 0.13
Nodes (16): TorrentMetaV1Info, TorrentMetaV1Owned, choose_piece_length(), compute_info_hash(), create_torrent(), create_torrent_raw(), CreateTorrentOptions, CreateTorrentRawResult (+8 more)

### Community 45 - "api.rs"
Cohesion: 0.11
Nodes (9): FileDetailsAttrs, ApiAddTorrentResponse, make_torrent_details(), torrent_file_mime_type(), TorrentDetailsResponse, TorrentDetailsResponseFile, Id, TorrentListResponse (+1 more)

### Community 46 - "package.json"
Cohesion: 0.08
Nodes (28): dependencies, lucide-react@^0.468.0, motion@^12.23.0, @radix-ui/react-dialog@^1.1.15, react@^19.1.0, react-dom@^19.1.0, @tauri-apps/api@~2.12.5, @tauri-apps/plugin-dialog@^2.4.0 (+20 more)

### Community 47 - "upnp_server_adapter.rs"
Cohesion: 0.15
Nodes (12): create_torrent(), decode_id(), encode_id(), is_single_file_at_root(), test_browse(), test_encode_id(), test_torrent_file_tree_flat(), test_torrent_file_tree_nested() (+4 more)

### Community 48 - "swarm.mjs"
Cohesion: 0.13
Nodes (13): startMseSwarm(), compactPeer(), message(), peerId, protocol, startPexSwarm(), encode(), message() (+5 more)

### Community 49 - "Error"
Cohesion: 0.07
Nodes (27): Error, BadTorrentBothSingleAndMultiFile, BadTorrentDuplicateFilenames, BadTorrentEmptyFilename, BadTorrentFileNoName, BadTorrentMultiFileEmpty, BadTorrentNoFiles, BadTorrentPathTraversal (+19 more)

### Community 50 - "torrent_state/streaming.rs"
Cohesion: 0.14
Nodes (7): FileStream, map_io_err!, poll_try_io!, PER_STREAM_BUF_DEFAULT, StreamId, StreamState, TorrentStreams

### Community 51 - "tauri.conf.json"
Cohesion: 0.07
Nodes (26): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+18 more)

### Community 52 - "dh768.rs"
Cohesion: 0.14
Nodes (13): bytes_to_u768(), Dh768, DH_PRIME_HEX, generated_secret_is_nonzero(), matches_external_bigint_vectors(), powm(), powm_u(), prime() (+5 more)

### Community 53 - "startup_notifications.smoke.mjs"
Cohesion: 0.12
Nodes (21): addedIds, addHeldSwarm(), binary, closeSession(), command(), deleteTestKey(), driver, driverPort (+13 more)

### Community 54 - "PeerState"
Cohesion: 0.15
Nodes (8): PeerState, Dead, NotNeeded, Queued, AggregatePeerStatsAtomic, atomic_dec(), atomic_inc(), MAX

### Community 55 - "steps"
Cohesion: 0.08
Nodes (23): CARGO_PROFILE_DEV_DEBUG, CARGO_TERM_COLOR, jobs, windows, name, on, pull_request, push (+15 more)

### Community 56 - "session_persistence/mod.rs"
Cohesion: 0.14
Nodes (4): deserialize_info_hash(), serialize_info_hash(), SerializedTorrent, SessionPersistenceStore

### Community 57 - "simulate_traffic.rs"
Cohesion: 0.14
Nodes (9): BASE_PORT, create_default_random_dir_with_torrents(), create_new_file_with_random_content(), create_one(), create_torrents(), FakeTorrent, generate_unique_torrent_name(), main() (+1 more)

### Community 58 - "transfers.ts"
Cohesion: 0.20
Nodes (13): actions, TransferRow(), adjacentQueuePosition(), availableTransferToggle(), byteUnits, formatBytes(), formatEta(), formatters (+5 more)

### Community 60 - "CompactSerialize"
Cohesion: 0.12
Nodes (4): CompactSerialize, SocketAddr, SocketAddrV4, SocketAddrV6

### Community 61 - "LivePeerState"
Cohesion: 0.12
Nodes (8): IncomingConnectionResult, AlreadyActive, InflightRequest, LivePeerState, RemoveInflightRequestResult, Expected, LateCanceled, Unexpected

### Community 62 - "Peer"
Cohesion: 0.22
Nodes (4): Peer, Connecting, Live, PeerTx

### Community 63 - "App.tsx"
Cohesion: 0.20
Nodes (13): AddTorrentDialog(), SessionStats, LibraryFilter, LibrarySort, sortValue(), visibleTorrents(), Details, droppedTorrent() (+5 more)

### Community 64 - "compact_ip.rs"
Cohesion: 0.11
Nodes (10): CompactIpAddr, CompactIpV4, CompactIpV6, CompactListInBufferOwned, CompactSocketAddr, CompactSocketAddr4, CompactSocketAddr6, SmallSlice (+2 more)

### Community 65 - "slow.rs"
Cohesion: 0.13
Nodes (5): sleep_from_reader(), SlowStorage, SlowStorage<U>, SlowStorageFactory, test_the_defaulted_methods_reach_the_underlying_storage()

### Community 66 - "Magnet"
Cohesion: 0.13
Nodes (6): Id32, Result, Magnet, MagnetError, NoInfoHash, test_parse_magnet_v2()

### Community 67 - "Settings"
Cohesion: 0.21
Nodes (7): get_settings(), Library, quotas_match_engine_capacity_and_zero_disables_the_limit(), save_settings(), saved_settings_tolerate_added_and_unknown_fields(), set_speed_limits(), Settings

### Community 68 - "AsyncReadVectored"
Cohesion: 0.23
Nodes (6): AsyncReadToVectoredCompat<T>, AsyncReadVectored, Box<T>, librqbit_utp::UtpStreamReadHalf, &mut T, tokio::net::tcp::OwnedReadHalf

### Community 69 - "dht_utils.rs"
Cohesion: 0.16
Nodes (7): init_logging(), LOG_INIT, read_metainfo_from_dht(), read_metainfo_from_peer_receiver(), ReadMetainfoResult, ChannelClosed, Found

### Community 70 - "SpeedEstimator"
Cohesion: 0.15
Nodes (3): ProgressSnapshot, SpeedEstimator, SessionStats

### Community 71 - "locale.ts"
Cohesion: 0.20
Nodes (13): Appearance, defaultAppearance, english, Language, LanguageContext, translate(), useLocale(), bytesPerSecond() (+5 more)

### Community 72 - "Ipv4Addr"
Cohesion: 0.12
Nodes (4): CompactSerializeFixedLen, IpAddr, Ipv4Addr, Ipv6Addr

### Community 73 - ".watch_folder"
Cohesion: 0.14
Nodes (5): Session, Session, ThreadCancelEvent, watch_adder(), watch_thread()

### Community 74 - "stream_connect.rs"
Cohesion: 0.16
Nodes (5): SocksProxyConfig, StreamConnectorArgs, test_parse_socks5(), test_parse_socks5h(), test_parse_with_password()

### Community 75 - "Id20"
Cohesion: 0.22
Nodes (12): Id20, AzureusStyle, generate_azereus_style(), generate_peer_id(), crate_version!, PeerId, AzureusStyle, test_azereus_peer_id_generation() (+4 more)

### Community 76 - "pex.smoke.mjs"
Cohesion: 0.16
Nodes (6): [binary, edge, mode], driver, environment, binary, metadata, webdriverCapabilities()

### Community 77 - "peers/mod.rs"
Cohesion: 0.30
Nodes (11): PeerRx, add_live_peer(), bitfield_completed_piece_by_piece_counts_as_seeder(), empty_bitfield(), full_bitfield(), full_bitfield_counts_as_seeder_and_is_uncounted_on_disconnect(), live_seeders(), make_peer_states() (+3 more)

### Community 79 - "listen.rs"
Cohesion: 0.18
Nodes (3): DEFAULT_MAX_PENDING_INCOMING_HANDSHAKE_CHECKS, ListenerOptions, ListenResult

### Community 80 - "peer/stats/atomic.rs"
Cohesion: 0.21
Nodes (4): backoff(), PeerCountersAtomic, PeerStats, PeerCounters

### Community 81 - "appearance.smoke.mjs"
Cohesion: 0.22
Nodes (12): binary, command(), openSession(), runFile, tray(), trayScript, waitUntil(), nativeProfilePid() (+4 more)

### Community 83 - "other.rs"
Cohesion: 0.20
Nodes (3): h_resolve_magnet(), Timeout, Timeout<DEFAULT_MS, MAX_MS>

### Community 85 - "Url"
Cohesion: 0.19
Nodes (6): HttpApiClient, AddTorrent<'a>, TorrentFileBytes, Url, InternalAddResult, read_local_file_including_stdin()

### Community 87 - "e2e.rs"
Cohesion: 0.23
Nodes (10): ListenerMode, TcpAndUtp, TcpOnly, UtpOnly, _test_e2e_download(), test_e2e_download_tcp(), _test_e2e_download_timeout_and_cleanups(), test_e2e_download_utp() (+2 more)

### Community 88 - "@tauri-apps/api"
Cohesion: 0.24
Nodes (8): @tauri-apps/api, vitest, nextPendingSource(), subscribeToSources(), drain(), subscribeToTray(), fields, settings

### Community 89 - "App"
Cohesion: 0.21
Nodes (7): App(), chooseTorrent(), control(), prepareSource(), runWindowAction(), WindowAction, WindowControls

### Community 90 - "T"
Cohesion: 0.21
Nodes (5): Compact, Compact<T>, test_same(), test_same_impl(), test_same_list_impl()

### Community 91 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, allowJs, checkJs, jsx, module, moduleResolution, noEmit, skipLibCheck (+4 more)

### Community 92 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, resolveJsonModule (+4 more)

### Community 93 - "AsyncWrite"
Cohesion: 0.24
Nodes (6): Accept, .KIND, Arc<UtpSocketUdp>, .KIND, TcpListener, .KIND

### Community 95 - "tracing_subscriber_config_utils.rs"
Cohesion: 0.27
Nodes (5): init_logging(), InitLoggingOptions, InitLoggingResult, LineBroadcast, Subscriber

### Community 96 - "result"
Cohesion: 0.29
Nodes (4): h_dht_stats(), h_dht_table(), h_set_rust_log(), h_stream_logs()

### Community 97 - "DetailPane.tsx"
Cohesion: 0.24
Nodes (9): DetailPaneContent(), DetailPaneContentProps, TabId, FilesTab(), TabButton(), TabButtonProps, TabList(), TabListProps (+1 more)

### Community 99 - "MseMode"
Cohesion: 0.22
Nodes (7): MseMode, Disabled, Enabled, Forced, PeerConnection, PeerConnection<H>, PeerConnectionOptions

### Community 100 - "dependencies"
Cohesion: 0.18
Nodes (11): lodash.sortby, @restart/ui, zustand, dependencies, lodash.debounce@^4.0.8, lodash.sortby@^4.7, react@^19, react-icons@^5.3.0 (+3 more)

### Community 102 - "e2e_another_local_client.rs"
Cohesion: 0.33
Nodes (9): BINARY_SYMLINK, DEFAULT_LISTEN_ADDR, DEFAULT_OTHER_CLIENT_ADDR, OUTPUT_FOLDER, parse_listen_and_client_addr(), test_tcp_with_another_client(), test_utp_with_another_client(), test_with_another_client() (+1 more)

### Community 104 - "peer/stats/snapshot.rs"
Cohesion: 0.24
Nodes (5): PeerStats, PeerStatsFilterState, All, Live, PeerStatsSnapshot

### Community 105 - "pathbuf"
Cohesion: 0.29
Nodes (3): FileInfo, iter_piece_priorities(), test_iter_piece_priorities()

### Community 106 - "vectored_traits.rs"
Cohesion: 0.29
Nodes (4): AsyncReadToVectoredCompat, AsyncReadVectoredExt, AsyncReadVectoredIntoCompat, T

### Community 107 - "playlist.rs"
Cohesion: 0.51
Nodes (5): build_playlist_content(), get_host(), h_global_playlist(), h_torrent_playlist(), torrent_playlist_items()

### Community 111 - "e2e_padded_files.rs"
Cohesion: 0.39
Nodes (6): bdict(), bint(), bstr(), build_padded_torrent(), e2e_download_duplicate_pad_filenames(), test_e2e_download_duplicate_pad_filenames()

### Community 112 - "AzureusStyleKind"
Cohesion: 0.25
Nodes (8): AzureusStyleKind, Deluge, LibTorrent, Other, QBittorrent, RQBit, Transmission, UTorrent

### Community 113 - "RqbitWebUI"
Cohesion: 0.39
Nodes (5): customSetInterval(), RootWithMockAPI(), RootWithVersion(), MockAPI, RqbitWebUI()

### Community 116 - "file_selection_is_reported_persisted_and_restored_after_a_save_error"
Cohesion: 0.36
Nodes (5): pending_rechecks(), bulk_controls_include_checking_torrents_and_are_idempotent(), file_selection_is_reported_persisted_and_restored_after_a_save_error(), profile_can_be_reopened_after_its_owner_exits(), starts_with_a_backup_of_an_unreadable_engine_session()

### Community 117 - "DropChecks"
Cohesion: 0.29
Nodes (4): DropCheck, DropChecks, DropPlaceholder, T

### Community 118 - ".spawn"
Cohesion: 0.25
Nodes (4): AddIncomingPeerResult, Added, AlreadyActive, ConcurrencyLimitReached

### Community 120 - "LogLine.tsx"
Cohesion: 0.36
Nodes (7): JSONLogLine, Span, Fields(), LogLine, LogSpan(), SpanFields(), Line

### Community 127 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, dev:mock, preview

### Community 132 - "librqbit"
Cohesion: 0.67
Nodes (3): frost, librqbit, librqbit-core

## Knowledge Gaps
- **137 isolated node(s):** `CompactListInBufferOwned`, `SmallSlice`, `Encrypted`, `Plaintext`, `PlaintextPeer` (+132 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 814 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **47 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Id20` connect `Id20` to `Magnet`, `torrent_metainfo.rs`, `hash_id.rs`, `dht_utils.rs`, `MseMode`, `live/mod.rs`, `peer_info_reader/mod.rs`, `create_torrent_file.rs`, `peers/mod.rs`, `ManagedTorrent`, `ManagedTorrentShared`, `upnp_server_adapter.rs`, `peer_connection.rs`, `session_persistence/mod.rs`, `Peer`, `JsonSessionPersistenceStore`, `LivePeerState`, `TestPeerMetadata`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `TorrentStateLive` (e.g. with `.live()` and `.live_wait_initializing()`) actually correct?**
  _`TorrentStateLive` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `CompactListInBufferOwned`, `SmallSlice`, `Encrypted` to the rest of the system?**
  _137 weakly-connected nodes found - possible missing edges._
- **Should `mse/mod.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.05420054200542006 - nodes in this community are weakly interconnected._
- **Why does `TorrentStateLive` connect `TorrentStateLive` to `.set_peer_live`, `ValidPieceIndex`, `live/mod.rs`, `Limits`, `super`, `ManagedTorrent`, `ManagedTorrentShared`, `peer_connection.rs`, `session.rs`, `Session`, `PeerHandler`, `torrent_state/streaming.rs`, `SpeedEstimator`, `Id20`, `PeerStates`, `.task_manage_incoming_peer`, `.on_extended_handshake`, `SocketAddr`, `.spawn`, `LiveStats`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `ManagedTorrentShared` (e.g. with `.init()` and `.create()`) actually correct?**
  _`ManagedTorrentShared` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `desktop.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.0539906103286385 - nodes in this community are weakly interconnected._