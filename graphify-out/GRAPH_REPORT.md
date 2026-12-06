# Graph Report - Frost  (2026-12-06)

## Corpus Check
- 255 files · ~153,548 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 19 file(s) not represented in the graph (top: (none) 5, .exe 3, .torrent 3)

## Summary
- 3400 nodes · 8316 edges · 150 communities (104 shown, 46 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 176 edges (avg confidence: 0.77)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fb0a9ea4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- mse/mod.rs
- desktop.rs
- torrent_metainfo.rs
- transfer.rs
- e2e.rs
- AsyncReadVectored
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
- StreamConnector
- ApiError
- librqbit/src/lib.rs
- steps
- StorageFactory
- torrents.rs
- mock-api.ts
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
- ManagedTorrent
- PeerHandler
- Peer
- TorrentStateLive
- torrent_state/mod.rs
- torrent_state/streaming.rs
- BitV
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
- session_persistence/mod.rs
- ConnectionKind
- context
- librqbit/src/lib.rs
- steps
- live/mod.rs
- Id20
- duration
- FileListInput.tsx
- handlers/streaming.rs
- transfers.ts
- create_torrent_file.rs
- MseMode
- CompactSerialize
- locale.ts
- slow.rs
- Limits
- TorrentStorage
- dht_utils.rs
- simulate_traffic.rs
- AddTorrentDialog.tsx
- ManagedTorrentState
- compact_ip.rs
- opened_file.rs
- autostart.rs
- json.rs
- write_through_cache.rs
- tracing_subscriber_config_utils.rs
- .with_state
- Slice
- TransferInspector.tsx
- bitv.rs
- LivePeerState
- peer/stats/snapshot.rs
- file_ops.rs
- .as_ref
- arc
- Box<U>
- e2e_another_local_client.rs
- CompactListInBuffer<Buf, T>
- windows-tray.mjs
- App.tsx
- TorrentStreams
- utils.rs
- compilerOptions
- compilerOptions
- SessionStatsSnapshot
- trace
- Bytes
- peer_id.rs
- pathbuf
- @tauri-apps/api
- CustomStorage
- notifications.rs
- type_aliases.rs
- playlist.rs
- TimingStorage<U>
- .task_manage_incoming_peer
- rqbit-web.tsx
- librqbit/src/error.rs
- merge_streams
- .spawn
- TimedExistence
- configure.rs
- other.rs
- .on_extended_handshake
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
- `test_the_defaulted_methods_reach_the_underlying_storage()` --calls--> `assert_forwards_defaults()`  [INFERRED]
  src-tauri/vendor/librqbit/src/storage/middleware/slow.rs → src-tauri/vendor/librqbit/src/storage/test_util.rs
- `completed_transfers_are_announced_once_until_removed()` --calls--> `snapshot()`  [INFERRED]
  src-tauri/src/notifications.rs → src-tauri/src/transfer.rs
- `Library` --references--> `Store`  [INFERRED]
  src-tauri/src/transfer.rs → src-tauri/src/transfer/queue.rs
- `move_torrent()` --calls--> `parse_id()`  [INFERRED]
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

## Communities (150 total, 46 thin omitted)

### Community 0 - "mse/mod.rs"
Cohesion: 0.05
Nodes (47): BT_HANDSHAKE_LEN, BT_PROTOCOL_PREFIX, CRYPTO_RC4, derive_keys(), incoming(), IncomingOutcome, Encrypted, Plaintext (+39 more)

### Community 1 - "desktop.rs"
Cohesion: 0.06
Nodes (37): menu_for(), on_exit_requested(), opacity_and_system_preference_must_both_allow_acrylic(), process_id_is_only_exposed_in_a_qa_build(), qa_process_id(), qa_tray_action(), report(), run_tray_action() (+29 more)

### Community 2 - "torrent_metainfo.rs"
Cohesion: 0.06
Nodes (30): bdict(), bint(), bstr(), FileDetails, FileDetails<'_, BufType>, FileDetailsExt, FileIteratorName, FileIteratorName<'a, BufType> (+22 more)

### Community 3 - "transfer.rs"
Cohesion: 0.08
Nodes (39): add_magnet(), add_torrent(), bulk_controls_include_checking_torrents_and_are_idempotent(), bytes_per_second(), Details, estimates_handle_unknown_values_and_round_eta_up(), file_selection_is_reported_persisted_and_restored_after_a_save_error(), get_session_stats() (+31 more)

### Community 4 - "e2e.rs"
Cohesion: 0.09
Nodes (18): main(), run_cmd(), e2e_stream(), test_e2e_stream(), _test_e2e_download(), test_e2e_download_tcp(), _test_e2e_download_timeout_and_cleanups(), test_e2e_download_utp() (+10 more)

### Community 5 - "AsyncReadVectored"
Cohesion: 0.05
Nodes (29): Accept, .KIND, Arc<UtpSocketUdp>, .KIND, DEFAULT_MAX_PENDING_INCOMING_HANDSHAKE_CHECKS, ListenerMode, TcpAndUtp, TcpOnly (+21 more)

### Community 6 - "api-types.ts"
Cohesion: 0.07
Nodes (30): AddTorrentOptions, AddTorrentResponse, AggregatePeerStats, ConnectionKind, ConnectionStats, ConnectionStatSingle, ConnectionStatsPerFamily, Duration (+22 more)

### Community 7 - "react"
Cohesion: 0.15
Nodes (32): Button(), MagnetInput(), UploadButton(), ConfigModal(), ConfigModalProps, formatLimitHelp(), RateLimitsTab(), RateLimitsTabProps (+24 more)

### Community 8 - "queue.rs"
Cohesion: 0.09
Nodes (33): message(), default_theme(), Entry, get_settings(), in_queue(), Library, migrate(), move_torrent() (+25 more)

### Community 9 - "ActionBar.tsx"
Cohesion: 0.12
Nodes (36): lodash.debounce, react-virtuoso, react-virtuoso@^4.18.1, CardLayout(), ActionBar(), ActionBarProps, CompactLayout(), DetailPane() (+28 more)

### Community 10 - "session.rs"
Cohesion: 0.05
Nodes (22): ValidatedTorrentMetaV1Info, AddTorrentOptions, AddTorrentResponse, Added, AlreadyManaged, ListOnly, compute_only_files(), compute_only_files_regex() (+14 more)

### Community 11 - ".manage_peer"
Cohesion: 0.09
Nodes (8): ManagePeerArgs, PeerConnectionHandler, WriterRequest, Disconnect, Message, ReadChunkRequest, UtMetadata, UtPex

### Community 12 - "webui/package.json"
Cohesion: 0.05
Nodes (46): lodash.sortby, prettier, @restart/ui, @tailwindcss/vite, @types/lodash.debounce, @types/lodash.sortby, vite-plugin-svgr, dependencies (+38 more)

### Community 13 - "Error"
Cohesion: 0.05
Nodes (37): Error, Anyhow, BugInvalidPeerState, BugPeerNotFound, BugReadBufMakeContiguous, ChunkTrackerEmpty, Connect, ConnectDisabled (+29 more)

### Community 14 - "ip_ranges.rs"
Cohesion: 0.08
Nodes (14): interval_tree(), IntervalTreeWithSize, IpRange, V4, V6, IpRanges, LIST, parse_ip_range() (+6 more)

### Community 15 - "ChunkTracker"
Cohesion: 0.11
Nodes (12): BoxBitV, ChunkTracker, compute_chunk_have_status(), compute_queued_pieces(), compute_queued_pieces_unchecked(), compute_selected_pieces(), HaveNeededSelected, test_a_piece_queued_during_its_hash_check_is_dequeued_when_it_passes() (+4 more)

### Community 16 - "Lengths"
Cohesion: 0.10
Nodes (6): ChunkInfo, CurrentPiece, Lengths, PieceInfo, ValidPieceIndex, make_piece_bitfield()

### Community 17 - "TorrentIdOrHash"
Cohesion: 0.08
Nodes (15): FileDetailsAttrs, Api, ApiAddTorrentResponse, EmptyJsonResponse, make_torrent_details(), Result, torrent_file_mime_type(), TorrentDetailsResponse (+7 more)

### Community 18 - "TorrentListItem"
Cohesion: 0.13
Nodes (26): STATE_INITIALIZING, STATE_LIVE, STATE_PAUSED, TorrentListItem, PlaylistLink(), CompactLayoutProps, LV(), OverviewTab() (+18 more)

### Community 19 - "StreamConnector"
Cohesion: 0.17
Nodes (8): with_timeout(), CheckedIncomingConnection, accept_with_handshake(), IncomingHandshake, OutgoingHandshake, StreamConnector, BoxAsyncReadVectored, BoxAsyncWrite

### Community 20 - "ApiError"
Cohesion: 0.10
Nodes (13): ApiError, ApiErrorKind, DhtDisabled, OtherAnyhow, OtherCore, OtherError, Text, TorrentNotFound (+5 more)

### Community 21 - "librqbit/src/lib.rs"
Cohesion: 0.07
Nodes (8): aframe!, DhtSessionConfig, SessionOptions, SessionPersistenceConfig, Json, Postgres, SUPPORTED_SCHEMES, ConnectionOptions

### Community 22 - "steps"
Cohesion: 0.06
Nodes (37): env, if, runs-on, steps, timeout-minutes, CARGO_PROFILE_DEV_DEBUG, FROST_VERIFY_UPGRADE, upgrade_from_1_0_0 (+29 more)

### Community 23 - "StorageFactory"
Cohesion: 0.09
Nodes (9): CustomStorageFactory, InMemoryExampleStorageFactory, MmapFilesystemStorageFactory, SlowStorageFactory<U>, TimingStorageFactory<U>, WriteThroughCacheStorageFactory<U>, BoxStorageFactory, Middleware<U> (+1 more)

### Community 24 - "torrents.rs"
Cohesion: 0.15
Nodes (26): ApiTorrentListOpts, ApiState, AddPeersResult, CreateTorrentOutput, Magnet, Torrent, h_add_peers(), h_create_torrent() (+18 more)

### Community 25 - "mock-api.ts"
Cohesion: 0.14
Nodes (25): LiveTorrentStats, TorrentFile, deletedTorrents, FILE_EXTENSIONS, generateFiles(), generateInfoHash(), generateLiveStats(), generateState() (+17 more)

### Community 26 - "peers/mod.rs"
Cohesion: 0.18
Nodes (13): PeerRx, add_live_peer(), bitfield_completed_piece_by_piece_counts_as_seeder(), empty_bitfield(), full_bitfield(), full_bitfield_counts_as_seeder_and_is_uncounted_on_disconnect(), live_seeders(), make_peer_states() (+5 more)

### Community 27 - "window.smoke.mjs"
Cohesion: 0.18
Nodes (31): startSwarm(), binary, clickButton(), command(), execute(), getProcessId(), isMaximized(), openSession() (+23 more)

### Community 28 - "hash_id.rs"
Cohesion: 0.09
Nodes (6): Id, Id<N>, test_clone_to_owned_id20(), test_clone_to_owned_id32(), test_id32_truncate_for_dht_uses_first_20_bytes(), test_set_bit_range()

### Community 29 - "lengths.rs"
Cohesion: 0.15
Nodes (12): last_element_size(), make_lengths(), test_chunk_infos(), test_chunk_size(), test_chunks_in_piece(), test_compute_current_piece(), test_iter_pieces_within(), test_lengths_extensive() (+4 more)

### Community 30 - "piece_tracker.rs"
Cohesion: 0.15
Nodes (22): AcquireRequest, AcquireResult, NoneAvailable, Reserved, Stolen, InflightPiece, make_default_file_priorities(), make_test_chunk_tracker() (+14 more)

### Community 31 - "App"
Cohesion: 0.15
Nodes (22): App(), chooseTorrent(), commitRenameTag(), handleDeleteTag(), prepareSource(), submitNewTag(), togglePauseAll(), appendSample() (+14 more)

### Community 32 - "peer_info_reader/mod.rs"
Cohesion: 0.09
Nodes (4): Handler, HandlerLocked, read_metainfo_from_peer(), TorrentAndInfoBytes

### Community 33 - "read_buf.rs"
Cohesion: 0.14
Nodes (15): BUFLEN, can_read_long_metainfo_correctly(), handshake_cut_short_is_an_error(), handshake_split_across_reads_is_reassembled(), advance!, as_slices!, read_handshake_written_as(), ReadBuf (+7 more)

### Community 34 - "appearance.smoke.mjs"
Cohesion: 0.10
Nodes (15): checker, binary, command(), openSession(), runFile, tray(), trayScript, waitUntil() (+7 more)

### Community 35 - "upnp_server_adapter.rs"
Cohesion: 0.12
Nodes (13): create_torrent(), decode_id(), encode_id(), is_single_file_at_root(), Session, test_browse(), test_encode_id(), test_torrent_file_tree_flat() (+5 more)

### Community 38 - "Peer"
Cohesion: 0.17
Nodes (8): Peer, PeerState, Connecting, Dead, Live, NotNeeded, Queued, PeerTx

### Community 39 - "TorrentStateLive"
Cohesion: 0.13
Nodes (3): TorrentStateLive, TorrentStateLocked, timeit()

### Community 41 - "torrent_state/streaming.rs"
Cohesion: 0.20
Nodes (4): FileStream, map_io_err!, poll_try_io!, PER_STREAM_BUF_DEFAULT

### Community 42 - "BitV"
Cohesion: 0.14
Nodes (4): BitV, Box<dyn BitV>, BitVFactory, NonPersistentBitVFactory

### Community 43 - "package.json"
Cohesion: 0.06
Nodes (45): dependencies, lucide-react@^0.468.0, motion@^12.23.0, @radix-ui/react-dialog@^1.1.15, react@^19.1.0, react-dom@^19.1.0, @tauri-apps/api@~2.12.5, @tauri-apps/plugin-dialog@^2.4.0 (+37 more)

### Community 44 - "swarm.mjs"
Cohesion: 0.14
Nodes (13): startMseSwarm(), compactPeer(), message(), peerId, protocol, startPexSwarm(), encode(), message() (+5 more)

### Community 45 - "serialize"
Cohesion: 0.06
Nodes (24): bytes_to_u768(), Dh768, DH_PRIME_HEX, generated_secret_is_nonzero(), matches_external_bigint_vectors(), powm(), powm_u(), prime() (+16 more)

### Community 46 - "Error"
Cohesion: 0.07
Nodes (27): Error, BadTorrentBothSingleAndMultiFile, BadTorrentDuplicateFilenames, BadTorrentEmptyFilename, BadTorrentFileNoName, BadTorrentMultiFileEmpty, BadTorrentNoFiles, BadTorrentPathTraversal (+19 more)

### Community 47 - "actions.rs"
Cohesion: 0.22
Nodes (15): a_long_recheck_does_not_hold_the_queue_lock(), Library, output(), pending_rechecks(), Recheck, recheck_reads_disk_and_preserves_a_paused_selection(), remove_can_be_retried_after_a_session_write_failure_and_survives_restart(), remove_clears_recheck_error_even_without_journal() (+7 more)

### Community 48 - "SpeedEstimator"
Cohesion: 0.14
Nodes (3): ProgressSnapshot, SpeedEstimator, SessionStats

### Community 49 - "postgres.rs"
Cohesion: 0.14
Nodes (3): PgBitfield, PostgresSessionStorage, TorrentsTableRecord

### Community 50 - "tauri.conf.json"
Cohesion: 0.07
Nodes (26): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+18 more)

### Community 52 - "payload.rs"
Cohesion: 0.07
Nodes (8): accepts_normal_unicode_and_numbered_filenames(), is_regular_directory(), deletion_preserves_unlisted_files_and_rejects_shared_files_before_removing_any(), deletion_prunes_empty_subdirectories_and_root_folder(), Payload, rejects_ambiguous_and_reserved_windows_components(), reserve_output(), valid_component()

### Community 53 - "startup_notifications.smoke.mjs"
Cohesion: 0.14
Nodes (20): addedIds, addHeldSwarm(), binary, closeSession(), command(), deleteTestKey(), driver, driverPort (+12 more)

### Community 54 - "DetailPane.tsx"
Cohesion: 0.11
Nodes (19): PeerStats, PeerStatsSnapshot, DetailPaneContentProps, TabId, formatSpeed(), PeerSortColumn, PeerSortDirection, PeersTab() (+11 more)

### Community 55 - "session_persistence/mod.rs"
Cohesion: 0.11
Nodes (4): deserialize_info_hash(), SerializedTorrent, SessionPersistenceStore, StatsSnapshot

### Community 56 - "ConnectionKind"
Cohesion: 0.17
Nodes (4): ConnectionKind, Socks, Tcp, Utp

### Community 57 - "context"
Cohesion: 0.09
Nodes (5): dummy_mmap(), MmapFilesystemStorage, OpenedMmap, FilesystemStorage, FilesystemStorageFactory

### Community 58 - "librqbit/src/lib.rs"
Cohesion: 0.12
Nodes (6): MAGNET_LINK, AddTorrent, Session, ThreadCancelEvent, watch_adder(), watch_thread()

### Community 59 - "steps"
Cohesion: 0.08
Nodes (23): CARGO_PROFILE_DEV_DEBUG, CARGO_TERM_COLOR, jobs, windows, name, on, pull_request, push (+15 more)

### Community 60 - "live/mod.rs"
Cohesion: 0.13
Nodes (5): DEFAULT_PEER_REQUEST_WINDOW, FLUSH_BITV_EVERY_BYTES, AtomicStats, TorrentStatePaused, FileStorage

### Community 61 - "Id20"
Cohesion: 0.09
Nodes (9): Id20, Id32, Result, Magnet, MagnetError, NoInfoHash, test_parse_magnet_v2(), serialize_info_hash() (+1 more)

### Community 62 - "duration"
Cohesion: 0.09
Nodes (5): get_configuration_directory(), get_configuration_directory_linux(), MAX_FASTRESUME_CHECKS, TorrentStateInitializing, MAX

### Community 63 - "FileListInput.tsx"
Cohesion: 0.12
Nodes (26): react-icons, ErrorDetails, TorrentDetails, TorrentStats, IconButton(), PlaylistButtonProps, PlaylistIconButton(), PlaylistTextButton() (+18 more)

### Community 64 - "handlers/streaming.rs"
Cohesion: 0.16
Nodes (6): h_dht_stats(), h_dht_table(), h_set_rust_log(), h_stream_logs(), h_torrent_stream_file(), StreamPathParams

### Community 65 - "transfers.ts"
Cohesion: 0.13
Nodes (23): vitest, libraryCounts(), LibraryFilter, LibrarySort, selectedTorrent(), sortValue(), visibleTorrents(), VisibleTorrentsOptions (+15 more)

### Community 66 - "create_torrent_file.rs"
Cohesion: 0.15
Nodes (13): TorrentMetaV1Info, TorrentMetaV1Owned, choose_piece_length(), compute_info_hash(), create_torrent(), create_torrent_raw(), CreateTorrentOptions, CreateTorrentRawResult (+5 more)

### Community 67 - "MseMode"
Cohesion: 0.22
Nodes (7): MseMode, Disabled, Enabled, Forced, PeerConnection, PeerConnection<H>, PeerConnectionOptions

### Community 68 - "CompactSerialize"
Cohesion: 0.12
Nodes (4): CompactSerialize, SocketAddr, SocketAddrV4, SocketAddrV6

### Community 69 - "locale.ts"
Cohesion: 0.16
Nodes (15): Appearance, defaultAppearance, english, Language, LanguageContext, translate(), useLocale(), bytesPerSecond() (+7 more)

### Community 70 - "slow.rs"
Cohesion: 0.13
Nodes (5): sleep_from_reader(), SlowStorage, SlowStorage<U>, SlowStorageFactory, test_the_defaulted_methods_reach_the_underlying_storage()

### Community 71 - "Limits"
Cohesion: 0.06
Nodes (9): ApiRoot, check_response(), json_response(), InitialPeers, OnlyFiles, TorrentAddQueryParams, Limit, Limits (+1 more)

### Community 72 - "TorrentStorage"
Cohesion: 0.08
Nodes (4): InMemoryExampleStorage, InMemoryPiece, WriteThroughCacheStorage<U>, TorrentStorage

### Community 73 - "dht_utils.rs"
Cohesion: 0.15
Nodes (7): init_logging(), LOG_INIT, read_metainfo_from_dht(), read_metainfo_from_peer_receiver(), ReadMetainfoResult, ChannelClosed, Found

### Community 74 - "simulate_traffic.rs"
Cohesion: 0.13
Nodes (10): CHUNK_SIZE, BASE_PORT, create_default_random_dir_with_torrents(), create_new_file_with_random_content(), create_one(), create_torrents(), FakeTorrent, generate_unique_torrent_name() (+2 more)

### Community 75 - "AddTorrentDialog.tsx"
Cohesion: 0.27
Nodes (7): AddTorrentDialog(), Details, droppedTorrent(), Preview, selectedFiles(), TorrentFile, TorrentSource

### Community 76 - "ManagedTorrentState"
Cohesion: 0.18
Nodes (7): ManagedTorrentLocked, ManagedTorrentState, Error, Initializing, Live, None, Paused

### Community 77 - "compact_ip.rs"
Cohesion: 0.10
Nodes (15): Compact, CompactIpAddr, CompactIpV4, CompactIpV6, CompactListInBuffer, CompactListInBufferOwned, CompactSocketAddr, CompactSocketAddr4 (+7 more)

### Community 78 - "opened_file.rs"
Cohesion: 0.13
Nodes (10): check_pwrite_all_vectored(), File, OpenedFile, OpenedFileLocked, OurFileExt, pwrite_all_unvectored(), test_pwrite_all_unvectored_past_2gib(), test_pwrite_all_vectored() (+2 more)

### Community 79 - "autostart.rs"
Cohesion: 0.20
Nodes (11): command(), enabled(), exact_path_and_background_argument_are_registered_separately(), key_name(), profile_hash(), qa_keys_are_deterministic_and_distinct(), read(), registry_error() (+3 more)

### Community 81 - "write_through_cache.rs"
Cohesion: 0.07
Nodes (16): test_the_defaulted_methods_reach_the_underlying_storage(), TimingStorage, TimingStorageFactory, test_the_defaulted_methods_reach_the_underlying_storage(), WriteThroughCacheStorage, WriteThroughCacheStorageFactory, Middleware, SF (+8 more)

### Community 82 - "tracing_subscriber_config_utils.rs"
Cohesion: 0.15
Nodes (6): Write, init_logging(), InitLoggingOptions, InitLoggingResult, Subscriber, Writer

### Community 84 - "Slice"
Cohesion: 0.12
Nodes (4): CompactSerializeFixedLen, IpAddr, Ipv4Addr, Ipv6Addr

### Community 85 - "TransferInspector.tsx"
Cohesion: 0.25
Nodes (7): Sparkline(), sparklinePaths(), SparklineSeries, inspectorStatus(), TransferInspector(), rate(), FrostTag

### Community 86 - "bitv.rs"
Cohesion: 0.11
Nodes (8): BitBox<u8, Msb0>, BitfieldFile, DiskBackedBitV, DiskFlushRequest, older_background_snapshot_cannot_overwrite_synchronous_flush(), disabled_skips_mse_and_uses_single_connection(), forced_mse_failure_returns_error_without_redial(), fresh_redial_fallback_uses_a_new_stream()

### Community 87 - "LivePeerState"
Cohesion: 0.11
Nodes (8): IncomingConnectionResult, AlreadyActive, InflightRequest, LivePeerState, RemoveInflightRequestResult, Expected, LateCanceled, Unexpected

### Community 88 - "peer/stats/snapshot.rs"
Cohesion: 0.12
Nodes (9): backoff(), PeerCountersAtomic, PeerStats, PeerCounters, PeerStats, PeerStatsFilterState, All, Live (+1 more)

### Community 89 - "file_ops.rs"
Cohesion: 0.16
Nodes (4): FileOps, FileOps<'a>, update_hash_from_file(), FileInfos

### Community 91 - "arc"
Cohesion: 0.09
Nodes (6): h_api_root(), make_api_router(), HttpApi, HttpApiOptions, simple_basic_auth(), make_webui_router()

### Community 93 - "e2e_another_local_client.rs"
Cohesion: 0.33
Nodes (9): BINARY_SYMLINK, DEFAULT_LISTEN_ADDR, DEFAULT_OTHER_CLIENT_ADDR, OUTPUT_FOLDER, parse_listen_and_client_addr(), test_tcp_with_another_client(), test_utp_with_another_client(), test_with_another_client() (+1 more)

### Community 95 - "windows-tray.mjs"
Cohesion: 0.27
Nodes (8): nativeProfilePid(), runFile, runScript(), useNativeTray(), verifyNativeNotification(), [branch, sha, file, ...extra], git(), verify()

### Community 96 - "App.tsx"
Cohesion: 0.11
Nodes (14): control(), filters, SessionStats, Theme, ToastItem, attachLiquidGlassPointerTracking(), resetGlassVars(), SnowCanvas() (+6 more)

### Community 97 - "TorrentStreams"
Cohesion: 0.29
Nodes (3): StreamId, StreamState, TorrentStreams

### Community 98 - "utils.rs"
Cohesion: 0.29
Nodes (3): AggregatePeerStatsAtomic, atomic_dec(), atomic_inc()

### Community 99 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, allowJs, checkJs, jsx, module, moduleResolution, noEmit, skipLibCheck (+4 more)

### Community 100 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, resolveJsonModule (+4 more)

### Community 103 - "Bytes"
Cohesion: 0.15
Nodes (10): HttpApiClient, AddTorrent<'a>, TorrentFileBytes, Url, ParsedTorrentFile, read_local_file_including_stdin(), test_torrent_file_from_info_and_bytes(), torrent_file_from_info_bytes() (+2 more)

### Community 104 - "peer_id.rs"
Cohesion: 0.14
Nodes (19): AzureusStyle, AzureusStyleKind, Deluge, LibTorrent, Other, QBittorrent, RQBit, Transmission (+11 more)

### Community 105 - "pathbuf"
Cohesion: 0.25
Nodes (3): FileInfo, iter_piece_priorities(), test_iter_piece_priorities()

### Community 106 - "@tauri-apps/api"
Cohesion: 0.36
Nodes (5): @tauri-apps/api, nextPendingSource(), subscribeToSources(), drain(), subscribeToTray()

### Community 108 - "notifications.rs"
Cohesion: 0.43
Nodes (4): check(), completed_transfers_are_announced_once_until_removed(), show(), take_new()

### Community 110 - "playlist.rs"
Cohesion: 0.51
Nodes (5): build_playlist_content(), get_host(), h_global_playlist(), h_torrent_playlist(), torrent_playlist_items()

### Community 115 - "rqbit-web.tsx"
Cohesion: 0.25
Nodes (9): FileInput(), Header(), SettingsButtons(), APIContext, customSetInterval(), RootWithMockAPI(), RootWithVersion(), ContextType (+1 more)

### Community 119 - ".spawn"
Cohesion: 0.25
Nodes (4): AddIncomingPeerResult, Added, AlreadyActive, ConcurrencyLimitReached

### Community 125 - "other.rs"
Cohesion: 0.16
Nodes (3): h_resolve_magnet(), Timeout, Timeout<DEFAULT_MS, MAX_MS>

### Community 133 - "ChunkMarkingResult"
Cohesion: 0.29
Nodes (4): ChunkMarkingResult, Completed, NotCompleted, PreviouslyCompleted

### Community 134 - "stream_connect.rs"
Cohesion: 0.15
Nodes (5): SocksProxyConfig, StreamConnectorArgs, test_parse_socks5(), test_parse_socks5h(), test_parse_with_password()

### Community 138 - "librqbit"
Cohesion: 0.67
Nodes (3): frost, librqbit, librqbit-core

## Knowledge Gaps
- **137 isolated node(s):** `frost`, `Running`, `Stopping`, `Stopped`, `Up` (+132 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 833 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **46 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `CompactSerialize` connect `CompactSerialize` to `Slice`, `compact_ip.rs`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `TorrentStateLive` (e.g. with `.live()` and `.live_wait_initializing()`) actually correct?**
  _`TorrentStateLive` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `frost`, `Running`, `Stopping` to the rest of the system?**
  _137 weakly-connected nodes found - possible missing edges._
- **Should `mse/mod.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.054069938289744345 - nodes in this community are weakly interconnected._
- **Why does `Error` connect `Error` to `read_buf.rs`, `torrent_metainfo.rs`, `e2e.rs`, `librqbit/src/lib.rs`, `trace`, `stream_connect.rs`, `session.rs`, `.manage_peer`, `opened_file.rs`, `lengths.rs`, `tracing_subscriber_config_utils.rs`, `librqbit/src/error.rs`, `librqbit/src/lib.rs`, `peers/mod.rs`, `live/mod.rs`, `Id20`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `desktop.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.05874125874125874 - nodes in this community are weakly interconnected._
- **Why does `Session` connect `session.rs` to `transfer.rs`, `e2e.rs`, `AsyncReadVectored`, `ip_ranges.rs`, `TorrentIdOrHash`, `StreamConnector`, `librqbit/src/lib.rs`, `StorageFactory`, `upnp_server_adapter.rs`, `torrent_state/mod.rs`, `BitV`, `SpeedEstimator`, `ManagedTorrentShared`, `session_persistence/mod.rs`, `librqbit/src/lib.rs`, `create_torrent_file.rs`, `MseMode`, `Limits`, `simulate_traffic.rs`, `e2e_another_local_client.rs`, `Bytes`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._