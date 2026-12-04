# Graph Report - Frost-main  (2026-12-04)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 3306 nodes · 8117 edges · 148 communities (106 shown, 42 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 175 edges (avg confidence: 0.78)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fda524e4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- mse/mod.rs
- torrent_metainfo.rs
- desktop.rs
- transfer.rs
- listen.rs
- api-types.ts
- torrent_state/mod.rs
- react
- ActionBar.tsx
- session.rs
- queue.rs
- dh768.rs
- ManagedTorrentShared
- piece_tracker.rs
- Session
- webui/package.json
- TorrentIdOrHash
- ip_ranges.rs
- e2e.rs
- stream_connect.rs
- ChunkTracker
- FileListInput.tsx
- super
- ApiError
- Error
- PeerStates
- ValidPieceIndex
- TorrentStorage
- torrents.rs
- CompactSerialize
- duration
- BitV
- opened_file.rs
- serialize
- peer_info_reader/mod.rs
- PeerHandler
- window.smoke.mjs
- StorageFactory
- payload.rs
- hash_id.rs
- read_buf.rs
- torrent_state/streaming.rs
- upnp_server_adapter.rs
- with
- create_torrent_file.rs
- TorrentStateLive
- live/mod.rs
- librqbit/src/lib.rs
- SpeedEstimator
- package.json
- swarm.mjs
- Error
- tauri.conf.json
- json.rs
- api.rs
- CompactListInBuffer<Buf, T>
- Id20
- startup_notifications.smoke.mjs
- DetailPane.tsx
- path
- steps
- TorrentActions.tsx
- .manage_peer
- actions.rs
- PeerState
- peer_connection.rs
- http_api_types.rs
- postgres.rs
- transfers.ts
- handlers/streaming.rs
- http_api/mod.rs
- Magnet
- simulate_traffic.rs
- locale.ts
- AddTorrent
- compact_ip.rs
- watch.rs
- tracing_subscriber_config_utils.rs
- file_ops.rs
- App.tsx
- lengths.rs
- SlowStorage<U>
- dht_utils.rs
- autostart.rs
- JsonSessionPersistenceStore
- Limits
- other.rs
- context
- pex.smoke.mjs
- .as_ref
- LivePeerState
- appearance.smoke.mjs
- LogStream.tsx
- peer/stats/atomic.rs
- ConnectionKind
- App
- compilerOptions
- compilerOptions
- SessionStatsSnapshot
- trace
- dependencies
- http_api_client.rs
- pathbuf
- @tauri-apps/api
- playlist.rs
- TimingStorage<U>
- RqbitWebUI
- hashset
- handlers/mod.rs
- merge_streams
- .drop
- .spawn
- TimedExistence
- peer/stats/snapshot.rs
- file_selection_is_reported_persisted_and_restored_after_a_save_error
- configure.rs
- librqbit/src/error.rs
- modal-context.tsx
- get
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
- 1-file cycle: `src-tauri/vendor/librqbit/src/session.rs -> src-tauri/vendor/librqbit/src/session.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/upnp_server_adapter.rs -> src-tauri/vendor/librqbit/src/upnp_server_adapter.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/chunk_tracker.rs -> src-tauri/vendor/librqbit/src/chunk_tracker.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/file_info.rs -> src-tauri/vendor/librqbit/src/file_info.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/storage/mod.rs -> src-tauri/vendor/librqbit/src/storage/mod.rs`
- 1-file cycle: `src-tauri/src/transfer.rs -> src-tauri/src/transfer.rs`
- 1-file cycle: `src-tauri/vendor/librqbit/src/read_buf.rs -> src-tauri/vendor/librqbit/src/read_buf.rs`
- 1-file cycle: `src-tauri/src/desktop.rs -> src-tauri/src/desktop.rs`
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

## Communities (148 total, 42 thin omitted)

### Community 0 - "mse/mod.rs"
Cohesion: 0.05
Nodes (47): BT_HANDSHAKE_LEN, BT_PROTOCOL_PREFIX, CRYPTO_RC4, derive_keys(), incoming(), IncomingOutcome, Encrypted, Plaintext (+39 more)

### Community 1 - "torrent_metainfo.rs"
Cohesion: 0.06
Nodes (31): bdict(), bint(), bstr(), FileDetails, FileDetails<'_, BufType>, FileDetailsExt, FileIteratorName, FileIteratorName<'a, BufType> (+23 more)

### Community 2 - "desktop.rs"
Cohesion: 0.06
Nodes (37): menu_for(), on_exit_requested(), opacity_and_system_preference_must_both_allow_acrylic(), process_id_is_only_exposed_in_a_qa_build(), qa_process_id(), qa_tray_action(), report(), run_tray_action() (+29 more)

### Community 3 - "transfer.rs"
Cohesion: 0.08
Nodes (39): add_bytes(), add_magnet(), add_torrent(), bytes_per_second(), Details, estimates_handle_unknown_values_and_round_eta_up(), get_session_stats(), get_torrent_details() (+31 more)

### Community 4 - "listen.rs"
Cohesion: 0.06
Nodes (23): Accept, .KIND, Arc<UtpSocketUdp>, .KIND, DEFAULT_MAX_PENDING_INCOMING_HANDSHAKE_CHECKS, ListenerMode, TcpAndUtp, TcpOnly (+15 more)

### Community 5 - "api-types.ts"
Cohesion: 0.06
Nodes (51): AddTorrentOptions, AddTorrentResponse, AggregatePeerStats, ConnectionKind, ConnectionStats, ConnectionStatSingle, ConnectionStatsPerFamily, Duration (+43 more)

### Community 6 - "torrent_state/mod.rs"
Cohesion: 0.06
Nodes (11): ManagedTorrent, ManagedTorrentLocked, ManagedTorrentOptions, ManagedTorrentState, Error, Initializing, Live, None (+3 more)

### Community 7 - "react"
Cohesion: 0.16
Nodes (32): react, Button(), FileInput(), MagnetInput(), UploadButton(), ConfigModal(), ConfigModalProps, formatLimitHelp() (+24 more)

### Community 8 - "ActionBar.tsx"
Cohesion: 0.11
Nodes (40): react-virtuoso, react-virtuoso@^4.18.1, TorrentListItem, CardLayout(), ActionBar(), ActionBarProps, CompactLayout(), CompactLayoutProps (+32 more)

### Community 9 - "session.rs"
Cohesion: 0.08
Nodes (16): AddTorrentOptions, AddTorrentResponse, Added, AlreadyManaged, ListOnly, CheckedIncomingConnection, compute_only_files(), compute_only_files_regex() (+8 more)

### Community 10 - "queue.rs"
Cohesion: 0.09
Nodes (23): message(), Entry, get_settings(), in_queue(), Library, migrate(), move_torrent(), only_queue_members_get_a_position_and_it_matches_move_torrent() (+15 more)

### Community 11 - "dh768.rs"
Cohesion: 0.07
Nodes (32): AzureusStyle, AzureusStyleKind, Deluge, LibTorrent, Other, QBittorrent, RQBit, Transmission (+24 more)

### Community 12 - "ManagedTorrentShared"
Cohesion: 0.08
Nodes (7): compute_selected_pieces(), MAX_FASTRESUME_CHECKS, TorrentStateInitializing, ManagedTorrentShared, TorrentMetadata, TorrentStatePaused, FileStorage

### Community 13 - "piece_tracker.rs"
Cohesion: 0.13
Nodes (23): AcquireRequest, AcquireResult, NoneAvailable, Reserved, Stolen, InflightPiece, make_default_file_priorities(), make_test_chunk_tracker() (+15 more)

### Community 14 - "Session"
Cohesion: 0.07
Nodes (6): PeerRxTorrentInfo, remove_files_and_dirs(), Session, SessionDatabase, TorrentId, ManagedTorrentHandle

### Community 15 - "webui/package.json"
Cohesion: 0.07
Nodes (42): devDependencies, autoprefixer@^10.4.20, tailwindcss@^3.4.17, @types/react@^19.1.0, @types/react-dom@^19.1.0, typescript@~5.8.3, vite@^6.3.5, @vitejs/plugin-react@^4.4.0 (+34 more)

### Community 16 - "TorrentIdOrHash"
Cohesion: 0.11
Nodes (7): Api, EmptyJsonResponse, Result, TorrentIdOrHash, Hash, BitVFactory, NonPersistentBitVFactory

### Community 17 - "ip_ranges.rs"
Cohesion: 0.09
Nodes (14): interval_tree(), IntervalTreeWithSize, IpRange, V4, V6, IpRanges, LIST, parse_ip_range() (+6 more)

### Community 18 - "e2e.rs"
Cohesion: 0.08
Nodes (19): main(), run_cmd(), e2e_stream(), test_e2e_stream(), _test_e2e_download(), test_e2e_download_tcp(), _test_e2e_download_timeout_and_cleanups(), test_e2e_download_utp() (+11 more)

### Community 19 - "stream_connect.rs"
Cohesion: 0.11
Nodes (12): with_timeout(), accept_with_handshake(), IncomingHandshake, OutgoingHandshake, SocksProxyConfig, StreamConnector, StreamConnectorArgs, test_parse_socks5() (+4 more)

### Community 20 - "ChunkTracker"
Cohesion: 0.09
Nodes (15): BoxBitV, ChunkMarkingResult, Completed, NotCompleted, PreviouslyCompleted, ChunkTracker, compute_chunk_have_status(), compute_queued_pieces() (+7 more)

### Community 21 - "FileListInput.tsx"
Cohesion: 0.12
Nodes (27): STATE_INITIALIZING, STATE_LIVE, STATE_PAUSED, TorrentStats, LV(), OverviewTab(), PiecesCanvas(), PiecesCanvasProps (+19 more)

### Community 22 - "super"
Cohesion: 0.08
Nodes (14): test_the_defaulted_methods_reach_the_underlying_storage(), test_the_defaulted_methods_reach_the_underlying_storage(), TimingStorage, TimingStorageFactory, test_the_defaulted_methods_reach_the_underlying_storage(), WriteThroughCacheStorage, WriteThroughCacheStorageFactory, test_the_defaulted_methods_survive_boxing() (+6 more)

### Community 23 - "ApiError"
Cohesion: 0.10
Nodes (13): ApiError, ApiErrorKind, DhtDisabled, OtherAnyhow, OtherCore, OtherError, Text, TorrentNotFound (+5 more)

### Community 24 - "Error"
Cohesion: 0.05
Nodes (37): Error, Anyhow, BugInvalidPeerState, BugPeerNotFound, BugReadBufMakeContiguous, ChunkTrackerEmpty, Connect, ConnectDisabled (+29 more)

### Community 25 - "PeerStates"
Cohesion: 0.16
Nodes (14): PeerRx, add_live_peer(), bitfield_completed_piece_by_piece_counts_as_seeder(), empty_bitfield(), full_bitfield(), full_bitfield_counts_as_seeder_and_is_uncounted_on_disconnect(), live_seeders(), make_peer_states() (+6 more)

### Community 26 - "ValidPieceIndex"
Cohesion: 0.10
Nodes (5): CurrentPiece, Lengths, PieceInfo, ValidPieceIndex, make_piece_bitfield()

### Community 27 - "TorrentStorage"
Cohesion: 0.06
Nodes (4): CustomStorage, WriteThroughCacheStorage<U>, Box<U>, TorrentStorage

### Community 28 - "torrents.rs"
Cohesion: 0.16
Nodes (25): ApiTorrentListOpts, ApiState, AddPeersResult, CreateTorrentOutput, Magnet, Torrent, h_add_peers(), h_create_torrent() (+17 more)

### Community 29 - "CompactSerialize"
Cohesion: 0.08
Nodes (8): CompactSerialize, CompactSerializeFixedLen, IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr, SocketAddrV4, SocketAddrV6

### Community 30 - "duration"
Cohesion: 0.10
Nodes (18): get_configuration_directory(), get_configuration_directory_linux(), MAGNET_LINK, BINARY_SYMLINK, DEFAULT_LISTEN_ADDR, DEFAULT_OTHER_CLIENT_ADDR, OUTPUT_FOLDER, parse_listen_and_client_addr() (+10 more)

### Community 31 - "BitV"
Cohesion: 0.10
Nodes (6): BitBox<u8, Msb0>, BitfieldFile, BitV, Box<dyn BitV>, DiskBackedBitV, DiskFlushRequest

### Community 32 - "opened_file.rs"
Cohesion: 0.10
Nodes (11): CHUNK_SIZE, check_pwrite_all_vectored(), File, OpenedFile, OpenedFileLocked, OurFileExt, pwrite_all_unvectored(), test_pwrite_all_unvectored_past_2gib() (+3 more)

### Community 33 - "serialize"
Cohesion: 0.09
Nodes (13): StatsSnapshot, DurationWithHumanReadable, format_seconds_to_time(), LiveStats, sample(), Speed, state_flattens_to_string_with_optional_paused(), TorrentStats (+5 more)

### Community 34 - "peer_info_reader/mod.rs"
Cohesion: 0.09
Nodes (4): Handler, HandlerLocked, read_metainfo_from_peer(), TorrentAndInfoBytes

### Community 36 - "window.smoke.mjs"
Cohesion: 0.18
Nodes (30): startSwarm(), binary, clickButton(), command(), execute(), getProcessId(), isMaximized(), openSession() (+22 more)

### Community 37 - "StorageFactory"
Cohesion: 0.09
Nodes (11): CustomStorageFactory, MmapFilesystemStorageFactory, FilesystemStorageFactory, TimingStorageFactory<U>, WriteThroughCacheStorageFactory<U>, BoxStorageFactory, Middleware, Middleware<U> (+3 more)

### Community 38 - "payload.rs"
Cohesion: 0.07
Nodes (8): accepts_normal_unicode_and_numbered_filenames(), is_regular_directory(), deletion_preserves_unlisted_files_and_rejects_shared_files_before_removing_any(), deletion_prunes_empty_subdirectories_and_root_folder(), Payload, rejects_ambiguous_and_reserved_windows_components(), reserve_output(), valid_component()

### Community 39 - "hash_id.rs"
Cohesion: 0.09
Nodes (5): Id, Id<N>, test_clone_to_owned_id20(), test_clone_to_owned_id32(), test_set_bit_range()

### Community 40 - "read_buf.rs"
Cohesion: 0.12
Nodes (15): BUFLEN, can_read_long_metainfo_correctly(), handshake_cut_short_is_an_error(), handshake_split_across_reads_is_reassembled(), advance!, as_slices!, read_handshake_written_as(), ReadBuf (+7 more)

### Community 41 - "torrent_state/streaming.rs"
Cohesion: 0.12
Nodes (7): FileStream, map_io_err!, poll_try_io!, PER_STREAM_BUF_DEFAULT, StreamId, StreamState, TorrentStreams

### Community 42 - "upnp_server_adapter.rs"
Cohesion: 0.13
Nodes (13): create_torrent(), decode_id(), encode_id(), is_single_file_at_root(), Session, test_browse(), test_encode_id(), test_torrent_file_tree_flat() (+5 more)

### Community 43 - "with"
Cohesion: 0.08
Nodes (30): env, if, runs-on, steps, timeout-minutes, CARGO_PROFILE_DEV_DEBUG, jobs, build (+22 more)

### Community 44 - "create_torrent_file.rs"
Cohesion: 0.13
Nodes (13): TorrentMetaV1Info, TorrentMetaV1Owned, choose_piece_length(), compute_info_hash(), create_torrent(), create_torrent_raw(), CreateTorrentOptions, CreateTorrentRawResult (+5 more)

### Community 46 - "live/mod.rs"
Cohesion: 0.09
Nodes (4): DEFAULT_PEER_REQUEST_WINDOW, FLUSH_BITV_EVERY_BYTES, format_peer_client_name(), AtomicStats

### Community 47 - "librqbit/src/lib.rs"
Cohesion: 0.08
Nodes (12): aframe!, MseMode, Disabled, Enabled, Forced, DhtSessionConfig, SessionOptions, SessionPersistenceConfig (+4 more)

### Community 48 - "SpeedEstimator"
Cohesion: 0.10
Nodes (5): ProgressSnapshot, SpeedEstimator, SessionStats, MAX, timeit()

### Community 49 - "package.json"
Cohesion: 0.08
Nodes (27): dependencies, lucide-react@^0.468.0, motion@^12.23.0, @radix-ui/react-dialog@^1.1.15, react@^19.1.0, react-dom@^19.1.0, @tauri-apps/api@~2.12.5, @tauri-apps/plugin-dialog@^2.4.0 (+19 more)

### Community 50 - "swarm.mjs"
Cohesion: 0.13
Nodes (13): startMseSwarm(), compactPeer(), message(), peerId, protocol, startPexSwarm(), encode(), message() (+5 more)

### Community 51 - "Error"
Cohesion: 0.07
Nodes (27): Error, BadTorrentBothSingleAndMultiFile, BadTorrentDuplicateFilenames, BadTorrentEmptyFilename, BadTorrentFileNoName, BadTorrentMultiFileEmpty, BadTorrentNoFiles, BadTorrentPathTraversal (+19 more)

### Community 52 - "tauri.conf.json"
Cohesion: 0.07
Nodes (26): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+18 more)

### Community 53 - "json.rs"
Cohesion: 0.12
Nodes (5): SerializedSessionDatabase, deserialize_info_hash(), serialize_info_hash(), SerializedTorrent, SessionPersistenceStore

### Community 54 - "api.rs"
Cohesion: 0.13
Nodes (7): FileDetailsAttrs, ApiAddTorrentResponse, make_torrent_details(), torrent_file_mime_type(), TorrentDetailsResponse, TorrentDetailsResponseFile, TorrentListResponse

### Community 55 - "CompactListInBuffer<Buf, T>"
Cohesion: 0.11
Nodes (5): Compact, Compact<T>, CompactListInBuffer, CompactListInBuffer<Buf, T>, test_same_impl()

### Community 56 - "Id20"
Cohesion: 0.17
Nodes (6): Id20, IncomingConnectionResult, AlreadyActive, Peer, Live, PeerTx

### Community 57 - "startup_notifications.smoke.mjs"
Cohesion: 0.12
Nodes (21): addedIds, addHeldSwarm(), binary, closeSession(), command(), deleteTestKey(), driver, driverPort (+13 more)

### Community 58 - "DetailPane.tsx"
Cohesion: 0.12
Nodes (21): PeerStats, DetailPane(), DetailPaneContent(), DetailPaneContentProps, TabId, FilesTab(), formatSpeed(), PeerSortColumn (+13 more)

### Community 59 - "path"
Cohesion: 0.10
Nodes (4): dummy_mmap(), MmapFilesystemStorage, OpenedMmap, FilesystemStorage

### Community 60 - "steps"
Cohesion: 0.08
Nodes (23): CARGO_PROFILE_DEV_DEBUG, CARGO_TERM_COLOR, jobs, windows, name, on, pull_request, push (+15 more)

### Community 61 - "TorrentActions.tsx"
Cohesion: 0.20
Nodes (15): react-icons, ErrorDetails, IconButton(), PlaylistButtonProps, PlaylistIconButton(), PlaylistLink(), PlaylistTextButton(), usePlaylistClipboard() (+7 more)

### Community 62 - ".manage_peer"
Cohesion: 0.17
Nodes (3): ManagePeerArgs, PeerConnection<H>, PeerConnectionHandler

### Community 63 - "actions.rs"
Cohesion: 0.24
Nodes (9): a_long_recheck_does_not_hold_the_queue_lock(), Library, output(), Recheck, recheck_reads_disk_and_preserves_a_paused_selection(), remove_clears_recheck_error_even_without_journal(), require_ready(), inspect_bytes() (+1 more)

### Community 64 - "PeerState"
Cohesion: 0.16
Nodes (8): PeerState, Connecting, Dead, NotNeeded, Queued, AggregatePeerStatsAtomic, atomic_dec(), atomic_inc()

### Community 65 - "peer_connection.rs"
Cohesion: 0.13
Nodes (8): PeerConnection, PeerConnectionOptions, WriterRequest, Disconnect, Message, ReadChunkRequest, UtMetadata, UtPex

### Community 66 - "http_api_types.rs"
Cohesion: 0.14
Nodes (7): InitialPeers, OnlyFiles, TorrentAddQueryParams, PeerStatsFilter, PeerStatsFilterState, All, Live

### Community 67 - "postgres.rs"
Cohesion: 0.17
Nodes (3): PgBitfield, PostgresSessionStorage, TorrentsTableRecord

### Community 68 - "transfers.ts"
Cohesion: 0.20
Nodes (13): actions, TransferRow(), adjacentQueuePosition(), availableTransferToggle(), byteUnits, formatBytes(), formatEta(), formatters (+5 more)

### Community 69 - "handlers/streaming.rs"
Cohesion: 0.16
Nodes (6): h_dht_stats(), h_dht_table(), h_set_rust_log(), h_stream_logs(), h_torrent_stream_file(), StreamPathParams

### Community 70 - "http_api/mod.rs"
Cohesion: 0.14
Nodes (3): HttpApi, HttpApiOptions, simple_basic_auth()

### Community 71 - "Magnet"
Cohesion: 0.12
Nodes (7): Id32, test_id32_truncate_for_dht_uses_first_20_bytes(), Result, Magnet, MagnetError, NoInfoHash, test_parse_magnet_v2()

### Community 72 - "simulate_traffic.rs"
Cohesion: 0.15
Nodes (9): BASE_PORT, create_default_random_dir_with_torrents(), create_new_file_with_random_content(), create_one(), create_torrents(), FakeTorrent, generate_unique_torrent_name(), main() (+1 more)

### Community 73 - "locale.ts"
Cohesion: 0.17
Nodes (15): Appearance, defaultAppearance, english, Language, LanguageContext, translate(), useLocale(), bytesPerSecond() (+7 more)

### Community 74 - "AddTorrent"
Cohesion: 0.15
Nodes (11): HttpApiClient, AddTorrent, AddTorrent<'a>, TorrentFileBytes, Url, ParsedTorrentFile, read_local_file_including_stdin(), test_torrent_file_from_info_and_bytes() (+3 more)

### Community 75 - "compact_ip.rs"
Cohesion: 0.11
Nodes (12): CompactIpAddr, CompactIpV4, CompactIpV6, CompactListInBufferOwned, CompactSocketAddr, CompactSocketAddr4, CompactSocketAddr6, SmallSlice (+4 more)

### Community 76 - "watch.rs"
Cohesion: 0.14
Nodes (5): Id, Session, ThreadCancelEvent, watch_adder(), watch_thread()

### Community 77 - "tracing_subscriber_config_utils.rs"
Cohesion: 0.15
Nodes (7): Write, init_logging(), InitLoggingOptions, InitLoggingResult, LineBroadcast, Subscriber, Writer

### Community 78 - "file_ops.rs"
Cohesion: 0.16
Nodes (4): ChunkInfo, FileOps, FileOps<'a>, update_hash_from_file()

### Community 79 - "App.tsx"
Cohesion: 0.20
Nodes (13): AddTorrentDialog(), SessionStats, LibraryFilter, LibrarySort, sortValue(), visibleTorrents(), Details, droppedTorrent() (+5 more)

### Community 80 - "lengths.rs"
Cohesion: 0.17
Nodes (12): last_element_size(), make_lengths(), test_chunk_infos(), test_chunk_size(), test_chunks_in_piece(), test_compute_current_piece(), test_iter_pieces_within(), test_lengths_extensive() (+4 more)

### Community 81 - "SlowStorage<U>"
Cohesion: 0.11
Nodes (5): sleep_from_reader(), SlowStorage, SlowStorage<U>, SlowStorageFactory, SlowStorageFactory<U>

### Community 82 - "dht_utils.rs"
Cohesion: 0.15
Nodes (7): init_logging(), LOG_INIT, read_metainfo_from_dht(), read_metainfo_from_peer_receiver(), ReadMetainfoResult, ChannelClosed, Found

### Community 83 - "autostart.rs"
Cohesion: 0.17
Nodes (11): command(), enabled(), exact_path_and_background_argument_are_registered_separately(), key_name(), profile_hash(), qa_keys_are_deterministic_and_distinct(), read(), registry_error() (+3 more)

### Community 85 - "Limits"
Cohesion: 0.20
Nodes (3): Limit, Limits, LimitsConfig

### Community 86 - "other.rs"
Cohesion: 0.16
Nodes (3): h_resolve_magnet(), Timeout, Timeout<DEFAULT_MS, MAX_MS>

### Community 87 - "context"
Cohesion: 0.15
Nodes (3): InMemoryExampleStorage, InMemoryExampleStorageFactory, InMemoryPiece

### Community 88 - "pex.smoke.mjs"
Cohesion: 0.16
Nodes (6): [binary, edge, mode], driver, environment, binary, metadata, webdriverCapabilities()

### Community 90 - "LivePeerState"
Cohesion: 0.15
Nodes (6): InflightRequest, LivePeerState, RemoveInflightRequestResult, Expected, LateCanceled, Unexpected

### Community 91 - "appearance.smoke.mjs"
Cohesion: 0.22
Nodes (12): binary, command(), openSession(), runFile, tray(), trayScript, waitUntil(), nativeProfilePid() (+4 more)

### Community 92 - "LogStream.tsx"
Cohesion: 0.24
Nodes (12): JSONLogLine, Span, Form(), Fields(), LogLine, LogSpan(), SpanFields(), Line (+4 more)

### Community 93 - "peer/stats/atomic.rs"
Cohesion: 0.22
Nodes (3): backoff(), PeerCountersAtomic, PeerStats

### Community 94 - "ConnectionKind"
Cohesion: 0.17
Nodes (4): ConnectionKind, Socks, Tcp, Utp

### Community 95 - "App"
Cohesion: 0.21
Nodes (7): App(), chooseTorrent(), control(), prepareSource(), runWindowAction(), WindowAction, WindowControls

### Community 96 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, allowJs, checkJs, jsx, module, moduleResolution, noEmit, skipLibCheck (+4 more)

### Community 97 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, resolveJsonModule (+4 more)

### Community 100 - "dependencies"
Cohesion: 0.17
Nodes (12): zustand@^5.0.8, lodash.debounce, lodash.sortby, @restart/ui, zustand, dependencies, lodash.debounce@^4.0.8, lodash.sortby@^4.7 (+4 more)

### Community 101 - "http_api_client.rs"
Cohesion: 0.29
Nodes (3): ApiRoot, check_response(), json_response()

### Community 102 - "pathbuf"
Cohesion: 0.25
Nodes (3): FileInfo, iter_piece_priorities(), test_iter_piece_priorities()

### Community 103 - "@tauri-apps/api"
Cohesion: 0.29
Nodes (6): @tauri-apps/api, vitest, nextPendingSource(), subscribeToSources(), drain(), subscribeToTray()

### Community 104 - "playlist.rs"
Cohesion: 0.51
Nodes (5): build_playlist_content(), get_host(), h_global_playlist(), h_torrent_playlist(), torrent_playlist_items()

### Community 107 - "RqbitWebUI"
Cohesion: 0.39
Nodes (5): customSetInterval(), RootWithMockAPI(), RootWithVersion(), MockAPI, RqbitWebUI()

### Community 108 - "hashset"
Cohesion: 0.43
Nodes (4): check(), completed_transfers_are_announced_once_until_removed(), show(), take_new()

### Community 111 - ".drop"
Cohesion: 0.29
Nodes (4): older_background_snapshot_cannot_overwrite_synchronous_flush(), disabled_skips_mse_and_uses_single_connection(), forced_mse_failure_returns_error_without_redial(), fresh_redial_fallback_uses_a_new_stream()

### Community 112 - ".spawn"
Cohesion: 0.25
Nodes (4): AddIncomingPeerResult, Added, AlreadyActive, ConcurrencyLimitReached

### Community 114 - "peer/stats/snapshot.rs"
Cohesion: 0.43
Nodes (3): PeerCounters, PeerStats, PeerStatsSnapshot

### Community 116 - "file_selection_is_reported_persisted_and_restored_after_a_save_error"
Cohesion: 0.43
Nodes (5): pending_rechecks(), bulk_controls_include_checking_torrents_and_are_idempotent(), file_selection_is_reported_persisted_and_restored_after_a_save_error(), profile_can_be_reopened_after_its_owner_exits(), starts_with_a_backup_of_an_unreadable_engine_session()

### Community 126 - "librqbit"
Cohesion: 0.67
Nodes (3): frost, librqbit, librqbit-core

## Knowledge Gaps
- **135 isolated node(s):** `CompactListInBufferOwned`, `SmallSlice`, `Encrypted`, `Plaintext`, `PlaintextPeer` (+130 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 809 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **42 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Id20` connect `Id20` to `torrent_metainfo.rs`, `peer_connection.rs`, `peer_info_reader/mod.rs`, `postgres.rs`, `torrent_state/mod.rs`, `Magnet`, `hash_id.rs`, `upnp_server_adapter.rs`, `dh768.rs`, `create_torrent_file.rs`, `ManagedTorrentShared`, `live/mod.rs`, `dht_utils.rs`, `e2e.rs`, `JsonSessionPersistenceStore`, `json.rs`, `PeerStates`, `LivePeerState`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `TorrentStateLive` (e.g. with `.live()` and `.live_wait_initializing()`) actually correct?**
  _`TorrentStateLive` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `CompactListInBufferOwned`, `SmallSlice`, `Encrypted` to the rest of the system?**
  _135 weakly-connected nodes found - possible missing edges._
- **Should `mse/mod.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.05420054200542006 - nodes in this community are weakly interconnected._
- **Why does `ManagedTorrentShared` connect `ManagedTorrentShared` to `torrent_state/mod.rs`, `session.rs`, `Session`, `stream_connect.rs`, `super`, `TorrentStorage`, `PeerHandler`, `StorageFactory`, `upnp_server_adapter.rs`, `create_torrent_file.rs`, `TorrentStateLive`, `live/mod.rs`, `librqbit/src/lib.rs`, `Id20`, `path`, `AddTorrent`, `SlowStorage<U>`, `context`, `TimingStorage<U>`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `torrent_metainfo.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.0579476861167002 - nodes in this community are weakly interconnected._
- **Why does `ValidPieceIndex` connect `ValidPieceIndex` to `piece_tracker.rs`, `ChunkTracker`, `super`, `PeerStates`, `TorrentStorage`, `PeerHandler`, `StorageFactory`, `torrent_state/streaming.rs`, `TorrentStateLive`, `live/mod.rs`, `Id20`, `.manage_peer`, `peer_connection.rs`, `file_ops.rs`, `lengths.rs`, `SlowStorage<U>`, `context`, `pathbuf`, `TimingStorage<U>`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._