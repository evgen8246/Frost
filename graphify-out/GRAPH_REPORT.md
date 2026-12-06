# Graph Report - Frost  (2026-12-06)

## Corpus Check
- 256 files · ~154,803 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 21 file(s) not represented in the graph (top: (none) 5, .exe 3, .ico 3)

## Summary
- 3409 nodes · 8353 edges · 157 communities (111 shown, 46 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 176 edges (avg confidence: 0.77)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d2a48069`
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
- .manage_peer
- webui/package.json
- Error
- ip_ranges.rs
- ChunkTracker
- Lengths
- TorrentIdOrHash
- TorrentListItem
- BoxAsyncReadVectored
- ApiError
- librqbit/src/lib.rs
- steps
- StorageFactory
- torrents.rs
- Session
- peers/mod.rs
- window.smoke.mjs
- hash_id.rs
- lengths.rs
- piece_tracker.rs
- App
- peer_info_reader/mod.rs
- read_buf.rs
- appearance.smoke.mjs
- upnp_server_adapter.rs
- AsyncReadVectored
- PeerHandler
- Peer
- TorrentStateLive
- torrent_state/mod.rs
- torrent_state/streaming.rs
- api.rs
- package.json
- swarm.mjs
- serialize
- Error
- actions.rs
- SpeedEstimator
- postgres.rs
- tauri.conf.json
- ManagedTorrentShared
- payload.rs
- startup_notifications.smoke.mjs
- DetailPane.tsx
- http_api_types.rs
- with_timeout
- mmap.rs
- librqbit/src/lib.rs
- steps
- live/mod.rs
- Id20
- context
- FileListInput.tsx
- handlers/streaming.rs
- transfers.ts
- create_torrent_file.rs
- peer_connection.rs
- CompactSerialize
- locale.ts
- super
- Limits
- TorrentStorage
- dht_utils.rs
- simulate_traffic.rs
- AddTorrentDialog.tsx
- dh768.rs
- compact_ip.rs
- OpenedFile
- autostart.rs
- json.rs
- write_through_cache.rs
- tracing_subscriber_config_utils.rs
- PeerStates
- Slice
- InMemoryExampleStorage
- bitv.rs
- LivePeerState
- peer/stats/snapshot.rs
- file_ops.rs
- .as_ref
- arc
- opened_file.rs
- e2e_another_local_client.rs
- CompactListInBuffer<Buf, T>
- windows-tray.mjs
- App.tsx
- FilesystemStorage
- utils.rs
- compilerOptions
- compilerOptions
- SessionStatsSnapshot
- trace
- Bytes
- peer_id.rs
- pathbuf
- @tauri-apps/api
- TrayMenu.tsx
- notifications.rs
- BlockingSpawner
- playlist.rs
- TimingStorage<U>
- .task_manage_incoming_peer
- handlers/mod.rs
- rqbit-web.tsx
- librqbit/src/error.rs
- merge_streams
- file_selection_is_reported_persisted_and_restored_after_a_save_error
- peer/stats/snapshot.rs
- TimedExistence
- .from_request_parts
- scripts
- OurFileExt
- other.rs
- PeerStatsFilter
- get
- AtomicStats
- modal-context.tsx
- ChunkMarkingResult
- stream_connect.rs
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
6. `Id20` - 54 edges
7. `TorrentMetadata` - 54 edges
8. `Lengths` - 52 edges
9. `TorrentStorage` - 44 edges
10. `PeerHandler` - 43 edges

## Surprising Connections (you probably didn't know these)
- `h_torrent_action_update_only_files()` --references--> `Json`  [INFERRED]
  src-tauri/vendor/librqbit/src/http_api/handlers/torrents.rs → src-tauri/vendor/librqbit/src/session.rs
- `completed_transfers_are_announced_once_until_removed()` --calls--> `snapshot()`  [INFERRED]
  src-tauri/src/notifications.rs → src-tauri/src/transfer.rs
- `Library` --references--> `Store`  [INFERRED]
  src-tauri/src/transfer.rs → src-tauri/src/transfer/queue.rs
- `move_torrent()` --calls--> `parse_id()`  [INFERRED]
  src-tauri/src/transfer/queue.rs → src-tauri/src/transfer.rs
- `read_legacy()` --calls--> `parse_id()`  [INFERRED]
  src-tauri/src/transfer/queue.rs → src-tauri/src/transfer.rs

## Import Cycles
- 1-file cycle: `src-tauri/src/desktop.rs -> src-tauri/src/desktop.rs`
- 1-file cycle: `src-tauri/src/transfer.rs -> src-tauri/src/transfer.rs`
- 1-file cycle: `src-tauri/src/main.rs -> src-tauri/src/main.rs`
- 1-file cycle: `src-tauri/vendor/librqbit-core/src/magnet.rs -> src-tauri/vendor/librqbit-core/src/magnet.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/session.rs -> src-tauri/vendor/librqbit/src/session.rs`
- 1-file cycle: `src-tauri/vendor/librqbit-core/src/compact_ip.rs -> src-tauri/vendor/librqbit-core/src/compact_ip.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/chunk_tracker.rs -> src-tauri/vendor/librqbit/src/chunk_tracker.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/read_buf.rs -> src-tauri/vendor/librqbit/src/read_buf.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/storage/filesystem/opened_file.rs -> src-tauri/vendor/librqbit/src/storage/filesystem/opened_file.rs`
- 1-file cycle: `src-tauri/vendor/librqbit-core/src/peer_id.rs -> src-tauri/vendor/librqbit-core/src/peer_id.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/upnp_server_adapter.rs -> src-tauri/vendor/librqbit/src/upnp_server_adapter.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/storage/mod.rs -> src-tauri/vendor/librqbit/src/storage/mod.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/file_info.rs -> src-tauri/vendor/librqbit/src/file_info.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/torrent_state/utils.rs -> src-tauri/vendor/librqbit/src/torrent_state/utils.rs`
- 2-file cycle: `src-tauri/vendor/librqbit/webui/src/components/modal/AlertModal.tsx -> src-tauri/vendor/librqbit/webui/src/rqbit-web.tsx -> src-tauri/vendor/librqbit/webui/src/components/modal/AlertModal.tsx`
- 2-file cycle: `src-tauri/vendor/librqbit/webui/src/components/compact/TableHeader.tsx -> src-tauri/vendor/librqbit/webui/src/components/compact/TorrentTable.tsx -> src-tauri/vendor/librqbit/webui/src/components/compact/TableHeader.tsx`
- 2-file cycle: `src-tauri/vendor/librqbit/src/session.rs -> src-tauri/vendor/librqbit/src/torrent_state/live/mod.rs -> src-tauri/vendor/librqbit/src/session.rs`
- 2-file cycle: `src-tauri/vendor/librqbit/src/api.rs -> src-tauri/vendor/librqbit/src/api_error.rs -> src-tauri/vendor/librqbit/src/api.rs`
- 2-file cycle: `src-tauri/vendor/librqbit/src/torrent_state/mod.rs -> src-tauri/vendor/librqbit/src/torrent_state/streaming.rs -> src-tauri/vendor/librqbit/src/torrent_state/mod.rs`
- 2-file cycle: `src-tauri/vendor/librqbit/src/torrent_state/live/peer/mod.rs -> src-tauri/vendor/librqbit/src/torrent_state/live/peers/mod.rs -> src-tauri/vendor/librqbit/src/torrent_state/live/peer/mod.rs`

## Communities (157 total, 46 thin omitted)

### Community 0 - "mse/mod.rs"
Cohesion: 0.05
Nodes (47): BT_HANDSHAKE_LEN, BT_PROTOCOL_PREFIX, CRYPTO_RC4, derive_keys(), incoming(), IncomingOutcome, Encrypted, Plaintext (+39 more)

### Community 1 - "desktop.rs"
Cohesion: 0.06
Nodes (44): hide_dwm_border(), on_exit_requested(), opacity_and_system_preference_must_both_allow_acrylic(), process_id_is_only_exposed_in_a_qa_build(), qa_process_id(), qa_tray_action(), report(), run_tray_action() (+36 more)

### Community 2 - "torrent_metainfo.rs"
Cohesion: 0.06
Nodes (31): bdict(), bint(), bstr(), FileDetails, FileDetails<'_, BufType>, FileDetailsExt, FileIteratorName, FileIteratorName<'a, BufType> (+23 more)

### Community 3 - "transfer.rs"
Cohesion: 0.09
Nodes (40): add_bytes(), add_magnet(), add_torrent(), bytes_per_second(), Details, estimates_handle_unknown_values_and_round_eta_up(), get_session_stats(), get_torrent_details() (+32 more)

### Community 4 - "e2e.rs"
Cohesion: 0.08
Nodes (21): handshake_cut_short_is_an_error(), handshake_split_across_reads_is_reassembled(), test_handshake(), e2e_stream(), test_e2e_stream(), _test_e2e_download(), test_e2e_download_tcp(), _test_e2e_download_timeout_and_cleanups() (+13 more)

### Community 5 - "listen.rs"
Cohesion: 0.10
Nodes (13): Accept, .KIND, Arc<UtpSocketUdp>, .KIND, DEFAULT_MAX_PENDING_INCOMING_HANDSHAKE_CHECKS, ListenerMode, TcpAndUtp, TcpOnly (+5 more)

### Community 6 - "api-types.ts"
Cohesion: 0.06
Nodes (52): AddTorrentOptions, AddTorrentResponse, AggregatePeerStats, ConnectionKind, ConnectionStats, ConnectionStatSingle, ConnectionStatsPerFamily, Duration (+44 more)

### Community 7 - "react"
Cohesion: 0.18
Nodes (27): Button(), MagnetInput(), UploadButton(), ConfigModal(), ConfigModalProps, formatLimitHelp(), RateLimitsTab(), RateLimitsTabProps (+19 more)

### Community 8 - "queue.rs"
Cohesion: 0.09
Nodes (32): default_theme(), Entry, get_settings(), in_queue(), Library, migrate(), move_torrent(), moving_down_uses_the_current_neighbor_after_a_torrent_finishes() (+24 more)

### Community 9 - "ActionBar.tsx"
Cohesion: 0.13
Nodes (33): react-virtuoso, CardLayout(), ActionBar(), ActionBarProps, CompactLayout(), DetailPane(), TableHeader(), TableHeaderProps (+25 more)

### Community 10 - "session.rs"
Cohesion: 0.07
Nodes (20): AddTorrentOptions, AddTorrentResponse, Added, AlreadyManaged, ListOnly, compute_only_files(), compute_only_files_regex(), InternalAddResult (+12 more)

### Community 12 - "webui/package.json"
Cohesion: 0.05
Nodes (47): lodash.sortby, prettier, @restart/ui, @tailwindcss/vite, @types/lodash.debounce, @types/lodash.sortby, vite-plugin-svgr, dependencies (+39 more)

### Community 13 - "Error"
Cohesion: 0.05
Nodes (37): Error, Anyhow, BugInvalidPeerState, BugPeerNotFound, BugReadBufMakeContiguous, ChunkTrackerEmpty, Connect, ConnectDisabled (+29 more)

### Community 14 - "ip_ranges.rs"
Cohesion: 0.08
Nodes (14): interval_tree(), IntervalTreeWithSize, IpRange, V4, V6, IpRanges, LIST, parse_ip_range() (+6 more)

### Community 15 - "ChunkTracker"
Cohesion: 0.10
Nodes (15): BoxBitV, ChunkTracker, compute_chunk_have_status(), compute_queued_pieces(), compute_queued_pieces_unchecked(), compute_selected_pieces(), HaveNeededSelected, test_a_piece_queued_during_its_hash_check_is_dequeued_when_it_passes() (+7 more)

### Community 16 - "Lengths"
Cohesion: 0.10
Nodes (4): CurrentPiece, Lengths, PieceInfo, ValidPieceIndex

### Community 17 - "TorrentIdOrHash"
Cohesion: 0.11
Nodes (8): Api, EmptyJsonResponse, Result, torrent_file_mime_type(), TorrentIdOrHash, Hash, BitVFactory, NonPersistentBitVFactory

### Community 18 - "TorrentListItem"
Cohesion: 0.09
Nodes (35): PeerStats, STATE_ERROR, STATE_INITIALIZING, STATE_LIVE, STATE_PAUSED, TorrentListItem, PlaylistLink(), CompactLayoutProps (+27 more)

### Community 19 - "BoxAsyncReadVectored"
Cohesion: 0.30
Nodes (6): ManagePeerArgs, CheckedIncomingConnection, accept_with_handshake(), IncomingHandshake, BoxAsyncReadVectored, BoxAsyncWrite

### Community 20 - "ApiError"
Cohesion: 0.11
Nodes (13): ApiError, ApiErrorKind, DhtDisabled, OtherAnyhow, OtherCore, OtherError, Text, TorrentNotFound (+5 more)

### Community 21 - "librqbit/src/lib.rs"
Cohesion: 0.11
Nodes (8): aframe!, DhtSessionConfig, SessionOptions, SessionPersistenceConfig, Json, Postgres, SUPPORTED_SCHEMES, ConnectionOptions

### Community 22 - "steps"
Cohesion: 0.06
Nodes (37): env, if, runs-on, steps, timeout-minutes, CARGO_PROFILE_DEV_DEBUG, FROST_VERIFY_UPGRADE, upgrade_from_1_0_0 (+29 more)

### Community 23 - "StorageFactory"
Cohesion: 0.07
Nodes (12): CustomStorageFactory, MmapFilesystemStorageFactory, FilesystemStorageFactory, SlowStorageFactory<U>, TimingStorageFactory<U>, WriteThroughCacheStorageFactory<U>, BoxStorageFactory, Middleware (+4 more)

### Community 24 - "torrents.rs"
Cohesion: 0.16
Nodes (25): ApiTorrentListOpts, ApiState, AddPeersResult, CreateTorrentOutput, Magnet, Torrent, h_add_peers(), h_create_torrent() (+17 more)

### Community 25 - "Session"
Cohesion: 0.06
Nodes (8): PeerRxTorrentInfo, remove_files_and_dirs(), Session, SessionDatabase, Session, TorrentId, ManagedTorrentHandle, Session

### Community 26 - "peers/mod.rs"
Cohesion: 0.29
Nodes (11): PeerRx, add_live_peer(), bitfield_completed_piece_by_piece_counts_as_seeder(), empty_bitfield(), full_bitfield(), full_bitfield_counts_as_seeder_and_is_uncounted_on_disconnect(), live_seeders(), make_peer_states() (+3 more)

### Community 27 - "window.smoke.mjs"
Cohesion: 0.18
Nodes (31): startSwarm(), binary, clickButton(), command(), execute(), getProcessId(), isMaximized(), openSession() (+23 more)

### Community 28 - "hash_id.rs"
Cohesion: 0.09
Nodes (6): Id, Id<N>, test_clone_to_owned_id20(), test_clone_to_owned_id32(), test_id32_truncate_for_dht_uses_first_20_bytes(), test_set_bit_range()

### Community 29 - "lengths.rs"
Cohesion: 0.18
Nodes (11): last_element_size(), make_lengths(), test_chunk_infos(), test_chunk_size(), test_chunks_in_piece(), test_compute_current_piece(), test_iter_pieces_within(), test_piece_length() (+3 more)

### Community 30 - "piece_tracker.rs"
Cohesion: 0.15
Nodes (22): AcquireRequest, AcquireResult, NoneAvailable, Reserved, Stolen, InflightPiece, make_default_file_priorities(), make_test_chunk_tracker() (+14 more)

### Community 31 - "App"
Cohesion: 0.11
Nodes (28): App(), chooseTorrent(), commitRenameTag(), handleDeleteTag(), prepareSource(), submitNewTag(), togglePauseAll(), appendSample() (+20 more)

### Community 32 - "peer_info_reader/mod.rs"
Cohesion: 0.10
Nodes (4): Handler, HandlerLocked, read_metainfo_from_peer(), TorrentAndInfoBytes

### Community 33 - "read_buf.rs"
Cohesion: 0.15
Nodes (11): BUFLEN, can_read_long_metainfo_correctly(), advance!, as_slices!, read_handshake_written_as(), ReadBuf, test_read_buf_miri(), test_ringbuf_advance() (+3 more)

### Community 34 - "appearance.smoke.mjs"
Cohesion: 0.10
Nodes (15): checker, binary, command(), openSession(), runFile, tray(), trayScript, waitUntil() (+7 more)

### Community 35 - "upnp_server_adapter.rs"
Cohesion: 0.14
Nodes (13): ValidatedTorrentMetaV1Info, create_torrent(), decode_id(), encode_id(), is_single_file_at_root(), test_browse(), test_encode_id(), test_torrent_file_tree_flat() (+5 more)

### Community 36 - "AsyncReadVectored"
Cohesion: 0.14
Nodes (10): AsyncReadToVectoredCompat, AsyncReadToVectoredCompat<T>, AsyncReadVectored, AsyncReadVectoredExt, AsyncReadVectoredIntoCompat, Box<T>, librqbit_utp::UtpStreamReadHalf, &mut T (+2 more)

### Community 38 - "Peer"
Cohesion: 0.16
Nodes (6): Peer, PeerState, Connecting, Dead, NotNeeded, Queued

### Community 39 - "TorrentStateLive"
Cohesion: 0.15
Nodes (3): TorrentStateLive, TorrentStateLocked, timeit()

### Community 40 - "torrent_state/mod.rs"
Cohesion: 0.06
Nodes (11): ManagedTorrent, ManagedTorrentLocked, ManagedTorrentOptions, ManagedTorrentState, Error, Initializing, Live, None (+3 more)

### Community 41 - "torrent_state/streaming.rs"
Cohesion: 0.14
Nodes (7): FileStream, map_io_err!, poll_try_io!, PER_STREAM_BUF_DEFAULT, StreamId, StreamState, TorrentStreams

### Community 42 - "api.rs"
Cohesion: 0.12
Nodes (6): FileDetailsAttrs, ApiAddTorrentResponse, make_torrent_details(), TorrentDetailsResponse, TorrentDetailsResponseFile, TorrentListResponse

### Community 43 - "package.json"
Cohesion: 0.07
Nodes (40): dependencies, lucide-react@^0.468.0, motion@^12.23.0, @radix-ui/react-dialog@^1.1.15, react@^19.1.0, react-dom@^19.1.0, @tauri-apps/api@~2.12.5, @tauri-apps/plugin-dialog@^2.4.0 (+32 more)

### Community 44 - "swarm.mjs"
Cohesion: 0.14
Nodes (13): startMseSwarm(), compactPeer(), message(), peerId, protocol, startPexSwarm(), encode(), message() (+5 more)

### Community 45 - "serialize"
Cohesion: 0.09
Nodes (13): StatsSnapshot, DurationWithHumanReadable, format_seconds_to_time(), LiveStats, sample(), Speed, state_flattens_to_string_with_optional_paused(), TorrentStats (+5 more)

### Community 46 - "Error"
Cohesion: 0.07
Nodes (27): Error, BadTorrentBothSingleAndMultiFile, BadTorrentDuplicateFilenames, BadTorrentEmptyFilename, BadTorrentFileNoName, BadTorrentMultiFileEmpty, BadTorrentNoFiles, BadTorrentPathTraversal (+19 more)

### Community 47 - "actions.rs"
Cohesion: 0.17
Nodes (11): a_long_recheck_does_not_hold_the_queue_lock(), Library, output(), pending_rechecks(), Recheck, recheck_reads_disk_and_preserves_a_paused_selection(), remove_can_be_retried_after_a_session_write_failure_and_survives_restart(), remove_clears_recheck_error_even_without_journal() (+3 more)

### Community 48 - "SpeedEstimator"
Cohesion: 0.13
Nodes (3): ProgressSnapshot, SpeedEstimator, SessionStats

### Community 49 - "postgres.rs"
Cohesion: 0.10
Nodes (5): SerializedTorrent, SessionPersistenceStore, PgBitfield, PostgresSessionStorage, TorrentsTableRecord

### Community 50 - "tauri.conf.json"
Cohesion: 0.07
Nodes (26): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+18 more)

### Community 51 - "ManagedTorrentShared"
Cohesion: 0.08
Nodes (7): test_lengths_extensive(), MAX_FASTRESUME_CHECKS, TorrentStateInitializing, ManagedTorrentShared, TorrentMetadata, TorrentStatePaused, FileStorage

### Community 52 - "payload.rs"
Cohesion: 0.07
Nodes (8): accepts_normal_unicode_and_numbered_filenames(), is_regular_directory(), message(), deletion_preserves_unlisted_files_and_rejects_shared_files_before_removing_any(), deletion_prunes_empty_subdirectories_and_root_folder(), Payload, rejects_ambiguous_and_reserved_windows_components(), valid_component()

### Community 53 - "startup_notifications.smoke.mjs"
Cohesion: 0.14
Nodes (20): addedIds, addHeldSwarm(), binary, closeSession(), command(), deleteTestKey(), driver, driverPort (+12 more)

### Community 54 - "DetailPane.tsx"
Cohesion: 0.12
Nodes (22): lodash.debounce, JSONLogLine, Span, DetailPaneContent(), DetailPaneContentProps, TabId, FilesTab(), Form() (+14 more)

### Community 55 - "http_api_types.rs"
Cohesion: 0.18
Nodes (3): InitialPeers, OnlyFiles, TorrentAddQueryParams

### Community 56 - "with_timeout"
Cohesion: 0.11
Nodes (6): with_timeout(), ConnectionKind, Socks, Tcp, Utp, OutgoingHandshake

### Community 57 - "mmap.rs"
Cohesion: 0.18
Nodes (3): dummy_mmap(), MmapFilesystemStorage, OpenedMmap

### Community 58 - "librqbit/src/lib.rs"
Cohesion: 0.17
Nodes (6): Id, AddTorrent, Session, ThreadCancelEvent, watch_adder(), watch_thread()

### Community 59 - "steps"
Cohesion: 0.08
Nodes (23): CARGO_PROFILE_DEV_DEBUG, CARGO_TERM_COLOR, jobs, windows, name, on, pull_request, push (+15 more)

### Community 60 - "live/mod.rs"
Cohesion: 0.11
Nodes (3): DEFAULT_PEER_REQUEST_WINDOW, FLUSH_BITV_EVERY_BYTES, format_peer_client_name()

### Community 61 - "Id20"
Cohesion: 0.11
Nodes (9): Id20, Id32, Result, Magnet, MagnetError, NoInfoHash, test_parse_magnet_v2(), deserialize_info_hash() (+1 more)

### Community 62 - "context"
Cohesion: 0.12
Nodes (11): main(), run_cmd(), get_configuration_directory(), get_configuration_directory_linux(), MAGNET_LINK, bdict(), bint(), bstr() (+3 more)

### Community 63 - "FileListInput.tsx"
Cohesion: 0.14
Nodes (21): react-icons, ErrorDetails, TorrentStats, IconButton(), PlaylistButtonProps, PlaylistIconButton(), PlaylistTextButton(), usePlaylistClipboard() (+13 more)

### Community 64 - "handlers/streaming.rs"
Cohesion: 0.18
Nodes (6): h_get_session_ratelimits(), h_update_session_ratelimits(), h_dht_stats(), h_dht_table(), h_set_rust_log(), h_stream_logs()

### Community 65 - "transfers.ts"
Cohesion: 0.14
Nodes (20): vitest, libraryCounts(), inspectorStatus(), TransferInspector(), rate(), actions, designStatus(), TransferRow() (+12 more)

### Community 66 - "create_torrent_file.rs"
Cohesion: 0.15
Nodes (11): TorrentMetaV1Owned, choose_piece_length(), compute_info_hash(), create_torrent(), create_torrent_raw(), CreateTorrentOptions, CreateTorrentRawResult, CreateTorrentResult (+3 more)

### Community 67 - "peer_connection.rs"
Cohesion: 0.08
Nodes (15): MseMode, Disabled, Enabled, Forced, disabled_skips_mse_and_uses_single_connection(), forced_mse_failure_returns_error_without_redial(), fresh_redial_fallback_uses_a_new_stream(), PeerConnection (+7 more)

### Community 68 - "CompactSerialize"
Cohesion: 0.12
Nodes (4): CompactSerialize, SocketAddr, SocketAddrV4, SocketAddrV6

### Community 69 - "locale.ts"
Cohesion: 0.18
Nodes (13): Appearance, defaultAppearance, english, Language, useLocale(), bytesPerSecond(), QueueFields, saveQueueSettings() (+5 more)

### Community 70 - "super"
Cohesion: 0.07
Nodes (11): sleep_from_reader(), SlowStorage, SlowStorage<U>, SlowStorageFactory, test_the_defaulted_methods_reach_the_underlying_storage(), test_the_defaulted_methods_reach_the_underlying_storage(), TimingStorage, TimingStorageFactory (+3 more)

### Community 71 - "Limits"
Cohesion: 0.15
Nodes (3): Limit, Limits, LimitsConfig

### Community 72 - "TorrentStorage"
Cohesion: 0.06
Nodes (4): CustomStorage, WriteThroughCacheStorage<U>, Box<U>, TorrentStorage

### Community 73 - "dht_utils.rs"
Cohesion: 0.15
Nodes (7): init_logging(), LOG_INIT, read_metainfo_from_dht(), read_metainfo_from_peer_receiver(), ReadMetainfoResult, ChannelClosed, Found

### Community 74 - "simulate_traffic.rs"
Cohesion: 0.14
Nodes (9): BASE_PORT, create_default_random_dir_with_torrents(), create_new_file_with_random_content(), create_one(), create_torrents(), FakeTorrent, generate_unique_torrent_name(), main() (+1 more)

### Community 75 - "AddTorrentDialog.tsx"
Cohesion: 0.27
Nodes (7): AddTorrentDialog(), Details, droppedTorrent(), Preview, selectedFiles(), TorrentFile, TorrentSource

### Community 76 - "dh768.rs"
Cohesion: 0.15
Nodes (13): bytes_to_u768(), Dh768, DH_PRIME_HEX, generated_secret_is_nonzero(), matches_external_bigint_vectors(), powm(), powm_u(), prime() (+5 more)

### Community 77 - "compact_ip.rs"
Cohesion: 0.10
Nodes (15): Compact, CompactIpAddr, CompactIpV4, CompactIpV6, CompactListInBuffer, CompactListInBufferOwned, CompactSocketAddr, CompactSocketAddr4 (+7 more)

### Community 78 - "OpenedFile"
Cohesion: 0.19
Nodes (3): OpenedFile, OpenedFileLocked, mark_file_sparse()

### Community 79 - "autostart.rs"
Cohesion: 0.16
Nodes (11): command(), enabled(), exact_path_and_background_argument_are_registered_separately(), key_name(), profile_hash(), qa_keys_are_deterministic_and_distinct(), read(), registry_error() (+3 more)

### Community 81 - "write_through_cache.rs"
Cohesion: 0.14
Nodes (8): CHUNK_SIZE, test_the_defaulted_methods_reach_the_underlying_storage(), WriteThroughCacheStorage, WriteThroughCacheStorageFactory, lengths(), NUM_PIECES, piece(), PIECE_LEN

### Community 82 - "tracing_subscriber_config_utils.rs"
Cohesion: 0.16
Nodes (7): Write, init_logging(), InitLoggingOptions, InitLoggingResult, LineBroadcast, Subscriber, Writer

### Community 84 - "Slice"
Cohesion: 0.12
Nodes (4): CompactSerializeFixedLen, IpAddr, Ipv4Addr, Ipv6Addr

### Community 85 - "InMemoryExampleStorage"
Cohesion: 0.17
Nodes (3): InMemoryExampleStorage, InMemoryExampleStorageFactory, InMemoryPiece

### Community 86 - "bitv.rs"
Cohesion: 0.09
Nodes (7): BitBox<u8, Msb0>, BitfieldFile, BitV, Box<dyn BitV>, DiskBackedBitV, DiskFlushRequest, older_background_snapshot_cannot_overwrite_synchronous_flush()

### Community 87 - "LivePeerState"
Cohesion: 0.10
Nodes (10): IncomingConnectionResult, AlreadyActive, InflightRequest, LivePeerState, Live, PeerTx, RemoveInflightRequestResult, Expected (+2 more)

### Community 88 - "peer/stats/snapshot.rs"
Cohesion: 0.22
Nodes (3): backoff(), PeerCountersAtomic, PeerStats

### Community 89 - "file_ops.rs"
Cohesion: 0.13
Nodes (4): ChunkInfo, FileOps, FileOps<'a>, update_hash_from_file()

### Community 91 - "arc"
Cohesion: 0.14
Nodes (3): HttpApi, HttpApiOptions, simple_basic_auth()

### Community 92 - "opened_file.rs"
Cohesion: 0.25
Nodes (6): check_pwrite_all_vectored(), File, pwrite_all_unvectored(), test_pwrite_all_unvectored_past_2gib(), test_pwrite_all_vectored(), test_pwrite_all_vectored_past_2gib()

### Community 93 - "e2e_another_local_client.rs"
Cohesion: 0.33
Nodes (9): BINARY_SYMLINK, DEFAULT_LISTEN_ADDR, DEFAULT_OTHER_CLIENT_ADDR, OUTPUT_FOLDER, parse_listen_and_client_addr(), test_tcp_with_another_client(), test_utp_with_another_client(), test_with_another_client() (+1 more)

### Community 95 - "windows-tray.mjs"
Cohesion: 0.27
Nodes (8): nativeProfilePid(), runFile, runScript(), useNativeTray(), verifyNativeNotification(), [branch, sha, file, ...extra], git(), verify()

### Community 96 - "App.tsx"
Cohesion: 0.13
Nodes (17): control(), filters, SessionStats, Theme, ToastItem, LibraryFilter, LibrarySort, selectedTorrent() (+9 more)

### Community 98 - "utils.rs"
Cohesion: 0.23
Nodes (4): AggregatePeerStatsAtomic, atomic_dec(), atomic_inc(), MAX

### Community 99 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, allowJs, checkJs, jsx, module, moduleResolution, noEmit, skipLibCheck (+4 more)

### Community 100 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, resolveJsonModule (+4 more)

### Community 103 - "Bytes"
Cohesion: 0.13
Nodes (8): ApiRoot, check_response(), HttpApiClient, json_response(), AddTorrent<'a>, TorrentFileBytes, Url, read_local_file_including_stdin()

### Community 104 - "peer_id.rs"
Cohesion: 0.13
Nodes (19): AzureusStyle, AzureusStyleKind, Deluge, LibTorrent, Other, QBittorrent, RQBit, Transmission (+11 more)

### Community 105 - "pathbuf"
Cohesion: 0.29
Nodes (3): FileInfo, iter_piece_priorities(), test_iter_piece_priorities()

### Community 106 - "@tauri-apps/api"
Cohesion: 0.36
Nodes (5): @tauri-apps/api, nextPendingSource(), subscribeToSources(), drain(), subscribeToTray()

### Community 107 - "TrayMenu.tsx"
Cohesion: 0.29
Nodes (6): attachLiquidGlassPointerTracking(), resetGlassVars(), translate(), applyAppearance(), TrayMenu(), TraySyncPayload

### Community 108 - "notifications.rs"
Cohesion: 0.43
Nodes (4): check(), completed_transfers_are_announced_once_until_removed(), show(), take_new()

### Community 110 - "playlist.rs"
Cohesion: 0.51
Nodes (5): build_playlist_content(), get_host(), h_global_playlist(), h_torrent_playlist(), torrent_playlist_items()

### Community 113 - ".task_manage_incoming_peer"
Cohesion: 0.16
Nodes (4): AddIncomingPeerResult, Added, AlreadyActive, ConcurrencyLimitReached

### Community 115 - "rqbit-web.tsx"
Cohesion: 0.21
Nodes (12): FileInput(), Footer(), FooterPiece(), Header(), SettingsButtons(), APIContext, customSetInterval(), RootWithMockAPI() (+4 more)

### Community 118 - "file_selection_is_reported_persisted_and_restored_after_a_save_error"
Cohesion: 0.43
Nodes (4): bulk_controls_include_checking_torrents_and_are_idempotent(), file_selection_is_reported_persisted_and_restored_after_a_save_error(), profile_can_be_reopened_after_its_owner_exits(), starts_with_a_backup_of_an_unreadable_engine_session()

### Community 119 - "peer/stats/snapshot.rs"
Cohesion: 0.43
Nodes (3): PeerCounters, PeerStats, PeerStatsSnapshot

### Community 123 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, tauri, test

### Community 125 - "other.rs"
Cohesion: 0.18
Nodes (4): h_resolve_magnet(), h_torrent_stream_file(), StreamPathParams, Timeout

### Community 126 - "PeerStatsFilter"
Cohesion: 0.40
Nodes (4): PeerStatsFilter, PeerStatsFilterState, All, Live

### Community 133 - "ChunkMarkingResult"
Cohesion: 0.29
Nodes (4): ChunkMarkingResult, Completed, NotCompleted, PreviouslyCompleted

### Community 134 - "stream_connect.rs"
Cohesion: 0.17
Nodes (6): SocksProxyConfig, StreamConnector, StreamConnectorArgs, test_parse_socks5(), test_parse_socks5h(), test_parse_with_password()

### Community 138 - "librqbit"
Cohesion: 0.67
Nodes (3): frost, librqbit, librqbit-core

## Knowledge Gaps
- **137 isolated node(s):** `frost`, `Running`, `Stopping`, `Stopped`, `Up` (+132 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 831 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **46 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `ValidPieceIndex` connect `Lengths` to `.manage_peer`, `ChunkTracker`, `BoxAsyncReadVectored`, `StorageFactory`, `peers/mod.rs`, `lengths.rs`, `piece_tracker.rs`, `PeerHandler`, `TorrentStateLive`, `torrent_state/streaming.rs`, `live/mod.rs`, `peer_connection.rs`, `super`, `TorrentStorage`, `write_through_cache.rs`, `PeerStates`, `InMemoryExampleStorage`, `LivePeerState`, `file_ops.rs`, `pathbuf`, `TimingStorage<U>`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `TorrentStateLive` (e.g. with `.live()` and `.live_wait_initializing()`) actually correct?**
  _`TorrentStateLive` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `frost`, `Running`, `Stopping` to the rest of the system?**
  _137 weakly-connected nodes found - possible missing edges._
- **Should `mse/mod.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.05420054200542006 - nodes in this community are weakly interconnected._
- **Why does `Id20` connect `Id20` to `peer_info_reader/mod.rs`, `torrent_metainfo.rs`, `create_torrent_file.rs`, `peer_connection.rs`, `e2e.rs`, `Peer`, `upnp_server_adapter.rs`, `peer_id.rs`, `dht_utils.rs`, `torrent_state/mod.rs`, `live/mod.rs`, `json.rs`, `postgres.rs`, `ManagedTorrentShared`, `LivePeerState`, `peers/mod.rs`, `hash_id.rs`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `desktop.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.056338028169014086 - nodes in this community are weakly interconnected._
- **Why does `Error` connect `Error` to `read_buf.rs`, `torrent_metainfo.rs`, `peer_connection.rs`, `e2e.rs`, `librqbit/src/lib.rs`, `trace`, `stream_connect.rs`, `session.rs`, `live/mod.rs`, `lengths.rs`, `tracing_subscriber_config_utils.rs`, `librqbit/src/error.rs`, `librqbit/src/lib.rs`, `peers/mod.rs`, `opened_file.rs`, `Id20`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._