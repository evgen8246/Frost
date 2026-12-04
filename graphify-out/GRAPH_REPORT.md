# Graph Report - Frost-main  (2026-12-04)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 3315 nodes · 8143 edges · 161 communities (109 shown, 52 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 175 edges (avg confidence: 0.78)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `12715168`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- mse/mod.rs
- desktop.rs
- torrent_metainfo.rs
- transfer.rs
- e2e.rs
- listen.rs
- api-types.ts
- react
- queue.rs
- ActionBar.tsx
- session.rs
- peer_connection.rs
- webui/package.json
- Error
- ip_ranges.rs
- ChunkTracker
- ValidPieceIndex
- TorrentIdOrHash
- FileListInput.tsx
- stream_connect.rs
- ApiError
- librqbit/src/lib.rs
- steps
- StorageFactory
- torrents.rs
- super
- PeerStates
- window.smoke.mjs
- hash_id.rs
- api.rs
- piece_tracker.rs
- Session
- peer_info_reader/mod.rs
- read_buf.rs
- appearance.smoke.mjs
- upnp_server_adapter.rs
- http_api_client.rs
- PeerHandler
- peer/mod.rs
- TorrentStateLive
- ManagedTorrent
- torrent_state/streaming.rs
- bitv.rs
- package.json
- swarm.mjs
- stats.rs
- Error
- actions.rs
- SpeedEstimator
- postgres.rs
- tauri.conf.json
- ManagedTorrentShared
- payload.rs
- startup_notifications.smoke.mjs
- DetailPane.tsx
- json.rs
- dh768.rs
- TorrentStorage
- watch.rs
- steps
- live/mod.rs
- Id20
- mmap.rs
- TorrentActions.tsx
- handlers/streaming.rs
- transfers.ts
- create_torrent_file.rs
- initializing.rs
- CompactSerialize
- locale.ts
- slow.rs
- http_api/mod.rs
- context
- dht_utils.rs
- simulate_traffic.rs
- App.tsx
- lengths.rs
- compact_ip.rs
- opened_file.rs
- autostart.rs
- JsonSessionPersistenceStore
- AddTorrent
- tracing_subscriber_config_utils.rs
- Limits
- Ipv4Addr
- torrent_state/mod.rs
- BitV
- LivePeerState
- peer/stats/atomic.rs
- file_ops.rs
- .as_ref
- LogStream.tsx
- OpenedFile
- e2e_another_local_client.rs
- CompactListInBuffer<Buf, T>
- ConnectionKind
- App
- T
- AggregatePeerStatsAtomic
- compilerOptions
- compilerOptions
- SessionStatsSnapshot
- debug
- dependencies
- peer_id.rs
- pathbuf
- @tauri-apps/api
- .acquire_piece
- Box<U>
- ManagedTorrentState
- playlist.rs
- BlockingSpawner
- TimingStorage<U>
- AzureusStyleKind
- RqbitWebUI
- handlers/mod.rs
- merge_streams
- file_selection_is_reported_persisted_and_restored_after_a_save_error
- .spawn
- TimedExistence
- configure.rs
- .set_peer_live
- .from_request_parts
- peer/stats/snapshot.rs
- logging.rs
- TestHarness
- PeerStatsFilter
- modal-context.tsx
- get
- ChunkMarkingResult
- StatsSnapshot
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
- 1-file cycle: `src-tauri/vendor/librqbit/src/session.rs -> src-tauri/vendor/librqbit/src/session.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/upnp_server_adapter.rs -> src-tauri/vendor/librqbit/src/upnp_server_adapter.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/chunk_tracker.rs -> src-tauri/vendor/librqbit/src/chunk_tracker.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/file_info.rs -> src-tauri/vendor/librqbit/src/file_info.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/read_buf.rs -> src-tauri/vendor/librqbit/src/read_buf.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/storage/filesystem/opened_file.rs -> src-tauri/vendor/librqbit/src/storage/filesystem/opened_file.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/storage/mod.rs -> src-tauri/vendor/librqbit/src/storage/mod.rs`
- 1-file cycle: `src-tauri/src/transfer.rs -> src-tauri/src/transfer.rs`
- 1-file cycle: `src-tauri/vendor/librqbit-core/src/magnet.rs -> src-tauri/vendor/librqbit-core/src/magnet.rs`
- 1-file cycle: `src-tauri/vendor/librqbit-core/src/peer_id.rs -> src-tauri/vendor/librqbit-core/src/peer_id.rs`
- 1-file cycle: `src-tauri/vendor/librqbit-core/src/compact_ip.rs -> src-tauri/vendor/librqbit-core/src/compact_ip.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/torrent_state/utils.rs -> src-tauri/vendor/librqbit/src/torrent_state/utils.rs`
- 1-file cycle: `src-tauri/src/main.rs -> src-tauri/src/main.rs`
- 2-file cycle: `src-tauri/vendor/librqbit/webui/src/components/modal/AlertModal.tsx -> src-tauri/vendor/librqbit/webui/src/rqbit-web.tsx -> src-tauri/vendor/librqbit/webui/src/components/modal/AlertModal.tsx`
- 2-file cycle: `src-tauri/vendor/librqbit/webui/src/components/compact/TableHeader.tsx -> src-tauri/vendor/librqbit/webui/src/components/compact/TorrentTable.tsx -> src-tauri/vendor/librqbit/webui/src/components/compact/TableHeader.tsx`
- 2-file cycle: `src-tauri/vendor/librqbit/src/session.rs -> src-tauri/vendor/librqbit/src/torrent_state/live/mod.rs -> src-tauri/vendor/librqbit/src/session.rs`
- 2-file cycle: `src-tauri/vendor/librqbit/src/api.rs -> src-tauri/vendor/librqbit/src/api_error.rs -> src-tauri/vendor/librqbit/src/api.rs`
- 2-file cycle: `src-tauri/vendor/librqbit/src/torrent_state/mod.rs -> src-tauri/vendor/librqbit/src/torrent_state/streaming.rs -> src-tauri/vendor/librqbit/src/torrent_state/mod.rs`
- 2-file cycle: `src-tauri/vendor/librqbit/src/torrent_state/live/peer/mod.rs -> src-tauri/vendor/librqbit/src/torrent_state/live/peers/mod.rs -> src-tauri/vendor/librqbit/src/torrent_state/live/peer/mod.rs`

## Communities (161 total, 52 thin omitted)

### Community 0 - "mse/mod.rs"
Cohesion: 0.05
Nodes (47): BT_HANDSHAKE_LEN, BT_PROTOCOL_PREFIX, CRYPTO_RC4, derive_keys(), incoming(), IncomingOutcome, Encrypted, Plaintext (+39 more)

### Community 1 - "desktop.rs"
Cohesion: 0.05
Nodes (41): menu_for(), on_exit_requested(), opacity_and_system_preference_must_both_allow_acrylic(), process_id_is_only_exposed_in_a_qa_build(), qa_process_id(), qa_tray_action(), report(), run_tray_action() (+33 more)

### Community 2 - "torrent_metainfo.rs"
Cohesion: 0.06
Nodes (30): bdict(), bint(), bstr(), FileDetails, FileDetails<'_, BufType>, FileDetailsExt, FileIteratorName, FileIteratorName<'a, BufType> (+22 more)

### Community 3 - "transfer.rs"
Cohesion: 0.07
Nodes (43): accepts_normal_unicode_and_numbered_filenames(), add_magnet(), add_torrent(), bytes_per_second(), Details, estimates_handle_unknown_values_and_round_eta_up(), get_session_stats(), get_torrent_details() (+35 more)

### Community 4 - "e2e.rs"
Cohesion: 0.05
Nodes (28): MAGNET_LINK, ListenerMode, TcpAndUtp, TcpOnly, UtpOnly, bdict(), bint(), bstr() (+20 more)

### Community 5 - "listen.rs"
Cohesion: 0.07
Nodes (19): Accept, .KIND, Arc<UtpSocketUdp>, .KIND, DEFAULT_MAX_PENDING_INCOMING_HANDSHAKE_CHECKS, ListenerOptions, ListenResult, TcpListener (+11 more)

### Community 6 - "api-types.ts"
Cohesion: 0.06
Nodes (51): AddTorrentOptions, AddTorrentResponse, AggregatePeerStats, ConnectionKind, ConnectionStats, ConnectionStatSingle, ConnectionStatsPerFamily, Duration (+43 more)

### Community 7 - "react"
Cohesion: 0.16
Nodes (32): react, Button(), FileInput(), MagnetInput(), UploadButton(), ConfigModal(), ConfigModalProps, formatLimitHelp() (+24 more)

### Community 8 - "queue.rs"
Cohesion: 0.09
Nodes (30): message(), Entry, get_settings(), in_queue(), Library, migrate(), move_torrent(), moving_down_uses_the_current_neighbor_after_a_torrent_finishes() (+22 more)

### Community 9 - "ActionBar.tsx"
Cohesion: 0.11
Nodes (40): react-virtuoso, react-virtuoso@^4.18.1, TorrentListItem, CardLayout(), ActionBar(), ActionBarProps, CompactLayout(), CompactLayoutProps (+32 more)

### Community 10 - "session.rs"
Cohesion: 0.08
Nodes (16): ValidatedTorrentMetaV1Info, AddTorrentOptions, AddTorrentResponse, Added, AlreadyManaged, ListOnly, CheckedIncomingConnection, compute_only_files() (+8 more)

### Community 11 - "peer_connection.rs"
Cohesion: 0.08
Nodes (11): ManagePeerArgs, PeerConnection, PeerConnection<H>, PeerConnectionHandler, PeerConnectionOptions, WriterRequest, Disconnect, Message (+3 more)

### Community 12 - "webui/package.json"
Cohesion: 0.07
Nodes (42): devDependencies, autoprefixer@^10.4.20, tailwindcss@^3.4.17, @types/react@^19.1.0, @types/react-dom@^19.1.0, typescript@~5.8.3, vite@^6.3.5, @vitejs/plugin-react@^4.4.0 (+34 more)

### Community 13 - "Error"
Cohesion: 0.05
Nodes (38): Error, Anyhow, BugInvalidPeerState, BugPeerNotFound, BugReadBufMakeContiguous, ChunkTrackerEmpty, Connect, ConnectDisabled (+30 more)

### Community 14 - "ip_ranges.rs"
Cohesion: 0.08
Nodes (14): interval_tree(), IntervalTreeWithSize, IpRange, V4, V6, IpRanges, LIST, parse_ip_range() (+6 more)

### Community 15 - "ChunkTracker"
Cohesion: 0.10
Nodes (15): BoxBitV, ChunkTracker, compute_chunk_have_status(), compute_queued_pieces(), compute_queued_pieces_unchecked(), compute_selected_pieces(), HaveNeededSelected, test_a_piece_queued_during_its_hash_check_is_dequeued_when_it_passes() (+7 more)

### Community 16 - "ValidPieceIndex"
Cohesion: 0.10
Nodes (5): ChunkInfo, CurrentPiece, Lengths, PieceInfo, ValidPieceIndex

### Community 17 - "TorrentIdOrHash"
Cohesion: 0.12
Nodes (7): Api, EmptyJsonResponse, Result, TorrentIdOrHash, Hash, BitVFactory, NonPersistentBitVFactory

### Community 18 - "FileListInput.tsx"
Cohesion: 0.12
Nodes (27): STATE_INITIALIZING, STATE_LIVE, STATE_PAUSED, TorrentStats, LV(), OverviewTab(), PiecesCanvas(), PiecesCanvasProps (+19 more)

### Community 19 - "stream_connect.rs"
Cohesion: 0.11
Nodes (12): with_timeout(), accept_with_handshake(), IncomingHandshake, OutgoingHandshake, SocksProxyConfig, StreamConnector, StreamConnectorArgs, test_parse_socks5() (+4 more)

### Community 20 - "ApiError"
Cohesion: 0.10
Nodes (13): ApiError, ApiErrorKind, DhtDisabled, OtherAnyhow, OtherCore, OtherError, Text, TorrentNotFound (+5 more)

### Community 21 - "librqbit/src/lib.rs"
Cohesion: 0.07
Nodes (13): get_configuration_directory(), get_configuration_directory_linux(), aframe!, MseMode, Disabled, Enabled, Forced, DhtSessionConfig (+5 more)

### Community 22 - "steps"
Cohesion: 0.06
Nodes (37): env, if, runs-on, steps, timeout-minutes, CARGO_PROFILE_DEV_DEBUG, FROST_VERIFY_UPGRADE, upgrade_from_1_0_0 (+29 more)

### Community 23 - "StorageFactory"
Cohesion: 0.08
Nodes (11): CustomStorageFactory, InMemoryExampleStorageFactory, MmapFilesystemStorageFactory, FilesystemStorageFactory, SlowStorageFactory<U>, TimingStorageFactory<U>, WriteThroughCacheStorageFactory<U>, BoxStorageFactory (+3 more)

### Community 24 - "torrents.rs"
Cohesion: 0.16
Nodes (25): ApiTorrentListOpts, ApiState, AddPeersResult, CreateTorrentOutput, Magnet, Torrent, h_add_peers(), h_create_torrent() (+17 more)

### Community 25 - "super"
Cohesion: 0.08
Nodes (13): test_the_defaulted_methods_reach_the_underlying_storage(), TimingStorage, TimingStorageFactory, test_the_defaulted_methods_reach_the_underlying_storage(), WriteThroughCacheStorage, WriteThroughCacheStorageFactory, test_the_defaulted_methods_survive_boxing(), assert_forwards_defaults() (+5 more)

### Community 26 - "PeerStates"
Cohesion: 0.17
Nodes (13): PeerRx, add_live_peer(), bitfield_completed_piece_by_piece_counts_as_seeder(), empty_bitfield(), full_bitfield(), full_bitfield_counts_as_seeder_and_is_uncounted_on_disconnect(), live_seeders(), make_peer_states() (+5 more)

### Community 27 - "window.smoke.mjs"
Cohesion: 0.18
Nodes (30): startSwarm(), binary, clickButton(), command(), execute(), getProcessId(), isMaximized(), openSession() (+22 more)

### Community 28 - "hash_id.rs"
Cohesion: 0.09
Nodes (6): Id, Id<N>, test_clone_to_owned_id20(), test_clone_to_owned_id32(), test_id32_truncate_for_dht_uses_first_20_bytes(), test_set_bit_range()

### Community 29 - "api.rs"
Cohesion: 0.09
Nodes (10): FileDetailsAttrs, ApiAddTorrentResponse, make_torrent_details(), torrent_file_mime_type(), TorrentDetailsResponse, TorrentDetailsResponseFile, Id, TorrentListResponse (+2 more)

### Community 30 - "piece_tracker.rs"
Cohesion: 0.18
Nodes (17): InflightPiece, make_default_file_priorities(), make_test_chunk_tracker(), make_test_file_infos(), peer(), PieceTracker, test_complete_piece(), test_fail_piece_requeues() (+9 more)

### Community 31 - "Session"
Cohesion: 0.10
Nodes (6): PeerRxTorrentInfo, remove_files_and_dirs(), Session, SessionDatabase, TorrentId, ManagedTorrentHandle

### Community 32 - "peer_info_reader/mod.rs"
Cohesion: 0.10
Nodes (4): Handler, HandlerLocked, read_metainfo_from_peer(), TorrentAndInfoBytes

### Community 33 - "read_buf.rs"
Cohesion: 0.12
Nodes (15): BUFLEN, can_read_long_metainfo_correctly(), handshake_cut_short_is_an_error(), handshake_split_across_reads_is_reassembled(), advance!, as_slices!, read_handshake_written_as(), ReadBuf (+7 more)

### Community 34 - "appearance.smoke.mjs"
Cohesion: 0.11
Nodes (18): binary, command(), openSession(), runFile, tray(), trayScript, waitUntil(), [binary, edge, mode] (+10 more)

### Community 35 - "upnp_server_adapter.rs"
Cohesion: 0.13
Nodes (13): create_torrent(), decode_id(), encode_id(), is_single_file_at_root(), Session, test_browse(), test_encode_id(), test_torrent_file_tree_flat() (+5 more)

### Community 36 - "http_api_client.rs"
Cohesion: 0.11
Nodes (7): ApiRoot, check_response(), HttpApiClient, json_response(), InitialPeers, OnlyFiles, TorrentAddQueryParams

### Community 38 - "peer/mod.rs"
Cohesion: 0.15
Nodes (10): IncomingConnectionResult, AlreadyActive, Peer, PeerState, Connecting, Dead, Live, NotNeeded (+2 more)

### Community 39 - "TorrentStateLive"
Cohesion: 0.15
Nodes (3): TorrentStateLive, TorrentStateLocked, timeit()

### Community 41 - "torrent_state/streaming.rs"
Cohesion: 0.13
Nodes (7): FileStream, map_io_err!, poll_try_io!, PER_STREAM_BUF_DEFAULT, StreamId, StreamState, TorrentStreams

### Community 42 - "bitv.rs"
Cohesion: 0.13
Nodes (7): BitfieldFile, DiskBackedBitV, DiskFlushRequest, older_background_snapshot_cannot_overwrite_synchronous_flush(), disabled_skips_mse_and_uses_single_connection(), forced_mse_failure_returns_error_without_redial(), fresh_redial_fallback_uses_a_new_stream()

### Community 43 - "package.json"
Cohesion: 0.08
Nodes (27): dependencies, lucide-react@^0.468.0, motion@^12.23.0, @radix-ui/react-dialog@^1.1.15, react@^19.1.0, react-dom@^19.1.0, @tauri-apps/api@~2.12.5, @tauri-apps/plugin-dialog@^2.4.0 (+19 more)

### Community 44 - "swarm.mjs"
Cohesion: 0.13
Nodes (13): startMseSwarm(), compactPeer(), message(), peerId, protocol, startPexSwarm(), encode(), message() (+5 more)

### Community 45 - "stats.rs"
Cohesion: 0.11
Nodes (11): DurationWithHumanReadable, format_seconds_to_time(), sample(), Speed, state_flattens_to_string_with_optional_paused(), TorrentStats, TorrentStatsState, Error (+3 more)

### Community 46 - "Error"
Cohesion: 0.07
Nodes (27): Error, BadTorrentBothSingleAndMultiFile, BadTorrentDuplicateFilenames, BadTorrentEmptyFilename, BadTorrentFileNoName, BadTorrentMultiFileEmpty, BadTorrentNoFiles, BadTorrentPathTraversal (+19 more)

### Community 47 - "actions.rs"
Cohesion: 0.19
Nodes (11): a_long_recheck_does_not_hold_the_queue_lock(), Library, output(), Recheck, recheck_reads_disk_and_preserves_a_paused_selection(), remove_can_be_retried_after_a_session_write_failure_and_survives_restart(), remove_clears_recheck_error_even_without_journal(), require_ready() (+3 more)

### Community 48 - "SpeedEstimator"
Cohesion: 0.10
Nodes (4): ProgressSnapshot, SpeedEstimator, SessionStats, MAX

### Community 49 - "postgres.rs"
Cohesion: 0.13
Nodes (3): PgBitfield, PostgresSessionStorage, TorrentsTableRecord

### Community 50 - "tauri.conf.json"
Cohesion: 0.07
Nodes (26): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+18 more)

### Community 52 - "payload.rs"
Cohesion: 0.09
Nodes (3): deletion_preserves_unlisted_files_and_rejects_shared_files_before_removing_any(), deletion_prunes_empty_subdirectories_and_root_folder(), Payload

### Community 53 - "startup_notifications.smoke.mjs"
Cohesion: 0.12
Nodes (21): addedIds, addHeldSwarm(), binary, closeSession(), command(), deleteTestKey(), driver, driverPort (+13 more)

### Community 54 - "DetailPane.tsx"
Cohesion: 0.12
Nodes (21): PeerStats, DetailPane(), DetailPaneContent(), DetailPaneContentProps, TabId, FilesTab(), formatSpeed(), PeerSortColumn (+13 more)

### Community 55 - "json.rs"
Cohesion: 0.13
Nodes (5): SerializedSessionDatabase, deserialize_info_hash(), serialize_info_hash(), SerializedTorrent, SessionPersistenceStore

### Community 56 - "dh768.rs"
Cohesion: 0.15
Nodes (13): bytes_to_u768(), Dh768, DH_PRIME_HEX, generated_secret_is_nonzero(), matches_external_bigint_vectors(), powm(), powm_u(), prime() (+5 more)

### Community 57 - "TorrentStorage"
Cohesion: 0.09
Nodes (3): CustomStorage, WriteThroughCacheStorage<U>, TorrentStorage

### Community 58 - "watch.rs"
Cohesion: 0.11
Nodes (6): main(), run_cmd(), Session, ThreadCancelEvent, watch_adder(), watch_thread()

### Community 59 - "steps"
Cohesion: 0.08
Nodes (23): CARGO_PROFILE_DEV_DEBUG, CARGO_TERM_COLOR, jobs, windows, name, on, pull_request, push (+15 more)

### Community 60 - "live/mod.rs"
Cohesion: 0.11
Nodes (3): DEFAULT_PEER_REQUEST_WINDOW, FLUSH_BITV_EVERY_BYTES, format_peer_client_name()

### Community 61 - "Id20"
Cohesion: 0.13
Nodes (7): Id20, Id32, Result, Magnet, MagnetError, NoInfoHash, test_parse_magnet_v2()

### Community 62 - "mmap.rs"
Cohesion: 0.10
Nodes (4): dummy_mmap(), MmapFilesystemStorage, OpenedMmap, FilesystemStorage

### Community 63 - "TorrentActions.tsx"
Cohesion: 0.20
Nodes (15): react-icons, ErrorDetails, IconButton(), PlaylistButtonProps, PlaylistIconButton(), PlaylistLink(), PlaylistTextButton(), usePlaylistClipboard() (+7 more)

### Community 64 - "handlers/streaming.rs"
Cohesion: 0.15
Nodes (6): h_dht_stats(), h_dht_table(), h_resolve_magnet(), h_torrent_stream_file(), StreamPathParams, Timeout

### Community 65 - "transfers.ts"
Cohesion: 0.20
Nodes (13): actions, TransferRow(), adjacentQueuePosition(), availableTransferToggle(), byteUnits, formatBytes(), formatEta(), formatters (+5 more)

### Community 66 - "create_torrent_file.rs"
Cohesion: 0.21
Nodes (12): TorrentMetaV1Info, TorrentMetaV1Owned, choose_piece_length(), compute_info_hash(), create_torrent(), create_torrent_raw(), CreateTorrentOptions, CreateTorrentRawResult (+4 more)

### Community 67 - "initializing.rs"
Cohesion: 0.13
Nodes (5): test_lengths_extensive(), MAX_FASTRESUME_CHECKS, TorrentStateInitializing, TorrentStatePaused, FileStorage

### Community 68 - "CompactSerialize"
Cohesion: 0.12
Nodes (4): CompactSerialize, SocketAddr, SocketAddrV4, SocketAddrV6

### Community 69 - "locale.ts"
Cohesion: 0.17
Nodes (15): Appearance, defaultAppearance, english, Language, LanguageContext, translate(), useLocale(), bytesPerSecond() (+7 more)

### Community 70 - "slow.rs"
Cohesion: 0.13
Nodes (5): sleep_from_reader(), SlowStorage, SlowStorage<U>, SlowStorageFactory, test_the_defaulted_methods_reach_the_underlying_storage()

### Community 71 - "http_api/mod.rs"
Cohesion: 0.15
Nodes (3): HttpApi, HttpApiOptions, simple_basic_auth()

### Community 72 - "context"
Cohesion: 0.13
Nodes (4): InMemoryExampleStorage, InMemoryPiece, SF, StorageFactoryExt

### Community 73 - "dht_utils.rs"
Cohesion: 0.14
Nodes (8): generate_peer_id(), init_logging(), LOG_INIT, read_metainfo_from_dht(), read_metainfo_from_peer_receiver(), ReadMetainfoResult, ChannelClosed, Found

### Community 74 - "simulate_traffic.rs"
Cohesion: 0.14
Nodes (9): CHUNK_SIZE, BASE_PORT, create_default_random_dir_with_torrents(), create_new_file_with_random_content(), create_one(), create_torrents(), FakeTorrent, generate_unique_torrent_name() (+1 more)

### Community 75 - "App.tsx"
Cohesion: 0.20
Nodes (13): AddTorrentDialog(), SessionStats, LibraryFilter, LibrarySort, sortValue(), visibleTorrents(), Details, droppedTorrent() (+5 more)

### Community 76 - "lengths.rs"
Cohesion: 0.17
Nodes (11): last_element_size(), make_lengths(), test_chunk_infos(), test_chunk_size(), test_chunks_in_piece(), test_compute_current_piece(), test_iter_pieces_within(), test_piece_length() (+3 more)

### Community 77 - "compact_ip.rs"
Cohesion: 0.11
Nodes (10): CompactIpAddr, CompactIpV4, CompactIpV6, CompactListInBufferOwned, CompactSocketAddr, CompactSocketAddr4, CompactSocketAddr6, SmallSlice (+2 more)

### Community 78 - "opened_file.rs"
Cohesion: 0.19
Nodes (7): check_pwrite_all_vectored(), File, OurFileExt, pwrite_all_unvectored(), test_pwrite_all_unvectored_past_2gib(), test_pwrite_all_vectored(), test_pwrite_all_vectored_past_2gib()

### Community 79 - "autostart.rs"
Cohesion: 0.17
Nodes (11): command(), enabled(), exact_path_and_background_argument_are_registered_separately(), key_name(), profile_hash(), qa_keys_are_deterministic_and_distinct(), read(), registry_error() (+3 more)

### Community 81 - "AddTorrent"
Cohesion: 0.19
Nodes (10): AddTorrent, AddTorrent<'a>, TorrentFileBytes, Url, ParsedTorrentFile, read_local_file_including_stdin(), test_torrent_file_from_info_and_bytes(), torrent_file_from_info_bytes() (+2 more)

### Community 82 - "tracing_subscriber_config_utils.rs"
Cohesion: 0.16
Nodes (6): Write, init_logging(), InitLoggingOptions, InitLoggingResult, Subscriber, Writer

### Community 83 - "Limits"
Cohesion: 0.20
Nodes (3): Limit, Limits, LimitsConfig

### Community 84 - "Ipv4Addr"
Cohesion: 0.12
Nodes (4): CompactSerializeFixedLen, IpAddr, Ipv4Addr, Ipv6Addr

### Community 85 - "torrent_state/mod.rs"
Cohesion: 0.15
Nodes (3): ManagedTorrentOptions, spawn_fatal_errors_receiver(), spawn_peer_adder()

### Community 86 - "BitV"
Cohesion: 0.14
Nodes (3): BitBox<u8, Msb0>, BitV, Box<dyn BitV>

### Community 87 - "LivePeerState"
Cohesion: 0.15
Nodes (6): InflightRequest, LivePeerState, RemoveInflightRequestResult, Expected, LateCanceled, Unexpected

### Community 88 - "peer/stats/atomic.rs"
Cohesion: 0.21
Nodes (4): backoff(), PeerCountersAtomic, PeerStats, PeerCounters

### Community 89 - "file_ops.rs"
Cohesion: 0.22
Nodes (3): FileOps, FileOps<'a>, update_hash_from_file()

### Community 91 - "LogStream.tsx"
Cohesion: 0.24
Nodes (12): JSONLogLine, Span, Form(), Fields(), LogLine, LogSpan(), SpanFields(), Line (+4 more)

### Community 92 - "OpenedFile"
Cohesion: 0.19
Nodes (3): OpenedFile, OpenedFileLocked, mark_file_sparse()

### Community 93 - "e2e_another_local_client.rs"
Cohesion: 0.23
Nodes (10): ConnectionOptions, BINARY_SYMLINK, DEFAULT_LISTEN_ADDR, DEFAULT_OTHER_CLIENT_ADDR, OUTPUT_FOLDER, parse_listen_and_client_addr(), test_tcp_with_another_client(), test_utp_with_another_client() (+2 more)

### Community 95 - "ConnectionKind"
Cohesion: 0.17
Nodes (4): ConnectionKind, Socks, Tcp, Utp

### Community 96 - "App"
Cohesion: 0.21
Nodes (7): App(), chooseTorrent(), control(), prepareSource(), runWindowAction(), WindowAction, WindowControls

### Community 97 - "T"
Cohesion: 0.21
Nodes (5): Compact, Compact<T>, test_same(), test_same_impl(), test_same_list_impl()

### Community 98 - "AggregatePeerStatsAtomic"
Cohesion: 0.32
Nodes (3): AggregatePeerStatsAtomic, atomic_dec(), atomic_inc()

### Community 99 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, allowJs, checkJs, jsx, module, moduleResolution, noEmit, skipLibCheck (+4 more)

### Community 100 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, resolveJsonModule (+4 more)

### Community 103 - "dependencies"
Cohesion: 0.17
Nodes (12): zustand@^5.0.8, lodash.debounce, lodash.sortby, @restart/ui, zustand, dependencies, lodash.debounce@^4.0.8, lodash.sortby@^4.7 (+4 more)

### Community 104 - "peer_id.rs"
Cohesion: 0.29
Nodes (10): AzureusStyle, generate_azereus_style(), crate_version!, PeerId, AzureusStyle, test_azereus_peer_id_generation(), try_decode_azureus_style(), try_decode_peer_id() (+2 more)

### Community 105 - "pathbuf"
Cohesion: 0.25
Nodes (3): FileInfo, iter_piece_priorities(), test_iter_piece_priorities()

### Community 106 - "@tauri-apps/api"
Cohesion: 0.29
Nodes (6): @tauri-apps/api, vitest, nextPendingSource(), subscribeToSources(), drain(), subscribeToTray()

### Community 107 - ".acquire_piece"
Cohesion: 0.36
Nodes (5): AcquireRequest, AcquireResult, NoneAvailable, Reserved, Stolen

### Community 109 - "ManagedTorrentState"
Cohesion: 0.20
Nodes (7): ManagedTorrentLocked, ManagedTorrentState, Error, Initializing, Live, None, Paused

### Community 110 - "playlist.rs"
Cohesion: 0.51
Nodes (5): build_playlist_content(), get_host(), h_global_playlist(), h_torrent_playlist(), torrent_playlist_items()

### Community 114 - "AzureusStyleKind"
Cohesion: 0.25
Nodes (8): AzureusStyleKind, Deluge, LibTorrent, Other, QBittorrent, RQBit, Transmission, UTorrent

### Community 115 - "RqbitWebUI"
Cohesion: 0.39
Nodes (5): customSetInterval(), RootWithMockAPI(), RootWithVersion(), MockAPI, RqbitWebUI()

### Community 118 - "file_selection_is_reported_persisted_and_restored_after_a_save_error"
Cohesion: 0.36
Nodes (5): pending_rechecks(), bulk_controls_include_checking_torrents_and_are_idempotent(), file_selection_is_reported_persisted_and_restored_after_a_save_error(), profile_can_be_reopened_after_its_owner_exits(), starts_with_a_backup_of_an_unreadable_engine_session()

### Community 119 - ".spawn"
Cohesion: 0.25
Nodes (4): AddIncomingPeerResult, Added, AlreadyActive, ConcurrencyLimitReached

### Community 130 - "PeerStatsFilter"
Cohesion: 0.40
Nodes (4): PeerStatsFilter, PeerStatsFilterState, All, Live

### Community 133 - "ChunkMarkingResult"
Cohesion: 0.50
Nodes (4): ChunkMarkingResult, Completed, NotCompleted, PreviouslyCompleted

### Community 138 - "librqbit"
Cohesion: 0.67
Nodes (3): frost, librqbit, librqbit-core

## Knowledge Gaps
- **137 isolated node(s):** `CompactListInBufferOwned`, `SmallSlice`, `Encrypted`, `Plaintext`, `PlaintextPeer` (+132 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 817 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **52 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `TorrentStateLive` connect `TorrentStateLive` to `.on_download_request`, `session.rs`, `peer_connection.rs`, `.read_chunk`, `ValidPieceIndex`, `PeerStates`, `api.rs`, `PeerHandler`, `ManagedTorrent`, `torrent_state/streaming.rs`, `stats.rs`, `SpeedEstimator`, `ManagedTorrentShared`, `live/mod.rs`, `Id20`, `initializing.rs`, `Limits`, `torrent_state/mod.rs`, `ManagedTorrentState`, `.task_manage_incoming_peer`, `.spawn`, `.set_peer_live`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `TorrentStateLive` (e.g. with `.live()` and `.live_wait_initializing()`) actually correct?**
  _`TorrentStateLive` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `CompactListInBufferOwned`, `SmallSlice`, `Encrypted` to the rest of the system?**
  _137 weakly-connected nodes found - possible missing edges._
- **Should `mse/mod.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.05420054200542006 - nodes in this community are weakly interconnected._
- **Why does `CompactSerialize` connect `CompactSerialize` to `Ipv4Addr`, `compact_ip.rs`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `desktop.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.0539906103286385 - nodes in this community are weakly interconnected._
- **Why does `Session` connect `Session` to `TestHarness`, `transfer.rs`, `e2e.rs`, `session.rs`, `ip_ranges.rs`, `TorrentIdOrHash`, `stream_connect.rs`, `librqbit/src/lib.rs`, `StorageFactory`, `api.rs`, `upnp_server_adapter.rs`, `SpeedEstimator`, `ManagedTorrentShared`, `json.rs`, `watch.rs`, `create_torrent_file.rs`, `simulate_traffic.rs`, `AddTorrent`, `Limits`, `torrent_state/mod.rs`, `e2e_another_local_client.rs`, `BlockingSpawner`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._