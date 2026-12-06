# Graph Report - Frost-design-review  (2026-12-06)

## Corpus Check
- 255 files · ~152,622 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: (none) 6, .exe 3, .torrent 3)

## Summary
- 3417 nodes · 8382 edges · 159 communities (115 shown, 44 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 179 edges (avg confidence: 0.78)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6c9cc44c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- mse/mod.rs
- desktop.rs
- torrent_metainfo.rs
- transfer.rs
- context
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
- super
- peers/mod.rs
- window.smoke.mjs
- hash_id.rs
- api.rs
- piece_tracker.rs
- App
- peer_info_reader/mod.rs
- read_buf.rs
- appearance.smoke.mjs
- upnp_server_adapter.rs
- http_api_types.rs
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
- dh768.rs
- TorrentStorage
- watch.rs
- steps
- live/mod.rs
- Id20
- path
- FileListInput.tsx
- handlers/streaming.rs
- transfers.ts
- create_torrent_file.rs
- peer_connection.rs
- CompactSerialize
- locale.ts
- slow.rs
- arc
- InMemoryExampleStorage
- dht_utils.rs
- simulate_traffic.rs
- AddTorrentDialog.tsx
- listen.rs
- compact_ip.rs
- opened_file.rs
- autostart.rs
- json.rs
- write_through_cache.rs
- tracing_subscriber_config_utils.rs
- PeerStates
- Slice
- library.ts
- devDependencies
- LivePeerState
- peer/stats/snapshot.rs
- file_ops.rs
- .as_ref
- LogLine.tsx
- OpenedFile
- e2e_another_local_client.rs
- CompactListInBuffer<Buf, T>
- windows-tray.mjs
- App.tsx
- T
- utils.rs
- compilerOptions
- compilerOptions
- SessionStatsSnapshot
- trace
- dependencies
- peer_id.rs
- pathbuf
- @tauri-apps/api
- ValidPieceIndex
- Box<U>
- hashset
- playlist.rs
- vite
- TimingStorage<U>
- .task_manage_incoming_peer
- @vitejs/plugin-react
- rqbit-web.tsx
- librqbit/src/error.rs
- merge_streams
- file_selection_is_reported_persisted_and_restored_after_a_save_error
- .as_borrowed
- TimedExistence
- configure.rs
- AtomicStats
- tailwindcss
- other.rs
- @types/react
- typescript
- scripts
- modal-context.tsx
- scripts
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
8. `react` - 53 edges
9. `Lengths` - 52 edges
10. `TorrentStorage` - 44 edges

## Surprising Connections (you probably didn't know these)
- `h_torrent_action_update_only_files()` --references--> `Json`  [INFERRED]
  src-tauri/vendor/librqbit/src/http_api/handlers/torrents.rs → src-tauri/vendor/librqbit/src/session.rs
- `test_the_defaulted_methods_reach_the_underlying_storage()` --calls--> `assert_forwards_defaults()`  [INFERRED]
  src-tauri/vendor/librqbit/src/storage/middleware/slow.rs → src-tauri/vendor/librqbit/src/storage/test_util.rs
- `react@^19` --declares--> `react`  [EXTRACTED]
  src-tauri/vendor/librqbit/webui/package.json → package.json
- `zustand@^5` --declares--> `zustand`  [EXTRACTED]
  src-tauri/vendor/librqbit/webui/package.json → package.json
- `autoprefixer@^10.4.16` --declares--> `autoprefixer`  [EXTRACTED]
  src-tauri/vendor/librqbit/webui/package.json → package.json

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

## Communities (159 total, 44 thin omitted)

### Community 0 - "mse/mod.rs"
Cohesion: 0.05
Nodes (47): BT_HANDSHAKE_LEN, BT_PROTOCOL_PREFIX, CRYPTO_RC4, derive_keys(), incoming(), IncomingOutcome, Encrypted, Plaintext (+39 more)

### Community 1 - "desktop.rs"
Cohesion: 0.06
Nodes (37): menu_for(), on_exit_requested(), opacity_and_system_preference_must_both_allow_acrylic(), process_id_is_only_exposed_in_a_qa_build(), qa_process_id(), qa_tray_action(), report(), run_tray_action() (+29 more)

### Community 2 - "torrent_metainfo.rs"
Cohesion: 0.06
Nodes (31): bdict(), bint(), bstr(), FileDetails, FileDetails<'_, BufType>, FileDetailsExt, FileIteratorName, FileIteratorName<'a, BufType> (+23 more)

### Community 3 - "transfer.rs"
Cohesion: 0.09
Nodes (35): add_magnet(), add_torrent(), bytes_per_second(), Details, estimates_handle_unknown_values_and_round_eta_up(), get_session_stats(), get_torrent_details(), inspect_torrent() (+27 more)

### Community 4 - "context"
Cohesion: 0.05
Nodes (32): main(), run_cmd(), get_configuration_directory(), get_configuration_directory_linux(), MAGNET_LINK, handshake_cut_short_is_an_error(), handshake_split_across_reads_is_reassembled(), test_handshake() (+24 more)

### Community 5 - "AsyncReadVectored"
Cohesion: 0.09
Nodes (16): Accept, .KIND, Arc<UtpSocketUdp>, .KIND, TcpListener, .KIND, AsyncReadToVectoredCompat, AsyncReadToVectoredCompat<T> (+8 more)

### Community 6 - "api-types.ts"
Cohesion: 0.06
Nodes (51): AddTorrentOptions, AddTorrentResponse, AggregatePeerStats, ConnectionKind, ConnectionStats, ConnectionStatSingle, ConnectionStatsPerFamily, Duration (+43 more)

### Community 7 - "react"
Cohesion: 0.16
Nodes (31): react, Button(), MagnetInput(), UploadButton(), ConfigModal(), ConfigModalProps, formatLimitHelp(), RateLimitsTab() (+23 more)

### Community 8 - "queue.rs"
Cohesion: 0.09
Nodes (32): default_theme(), Entry, get_settings(), in_queue(), Library, migrate(), move_torrent(), moving_down_uses_the_current_neighbor_after_a_torrent_finishes() (+24 more)

### Community 9 - "ActionBar.tsx"
Cohesion: 0.13
Nodes (36): zustand, TorrentActions(), CardLayout(), ActionBar(), ActionBarProps, CompactLayout(), TableHeader(), TableHeaderProps (+28 more)

### Community 10 - "session.rs"
Cohesion: 0.05
Nodes (28): ValidatedTorrentMetaV1Info, AddTorrentOptions, AddTorrentResponse, Added, AlreadyManaged, ListOnly, CheckedIncomingConnection, compute_only_files() (+20 more)

### Community 11 - ".manage_peer"
Cohesion: 0.17
Nodes (3): ManagePeerArgs, PeerConnection<H>, PeerConnectionHandler

### Community 12 - "webui/package.json"
Cohesion: 0.14
Nodes (19): prettier, @types/lodash.debounce, @types/lodash.sortby, @types/react-dom, vite-plugin-svgr, devDependencies, autoprefixer@^10.4.16, prettier@^3.7 (+11 more)

### Community 13 - "Error"
Cohesion: 0.05
Nodes (37): Error, Anyhow, BugInvalidPeerState, BugPeerNotFound, BugReadBufMakeContiguous, ChunkTrackerEmpty, Connect, ConnectDisabled (+29 more)

### Community 14 - "ip_ranges.rs"
Cohesion: 0.08
Nodes (14): interval_tree(), IntervalTreeWithSize, IpRange, V4, V6, IpRanges, LIST, parse_ip_range() (+6 more)

### Community 15 - "ChunkTracker"
Cohesion: 0.09
Nodes (12): BoxBitV, ChunkTracker, compute_chunk_have_status(), compute_queued_pieces(), compute_queued_pieces_unchecked(), HaveNeededSelected, test_a_piece_queued_during_its_hash_check_is_dequeued_when_it_passes(), test_compute_chunk_status() (+4 more)

### Community 16 - "Lengths"
Cohesion: 0.08
Nodes (16): ChunkInfo, last_element_size(), Lengths, make_lengths(), PieceInfo, test_chunk_infos(), test_chunk_size(), test_chunks_in_piece() (+8 more)

### Community 17 - "TorrentIdOrHash"
Cohesion: 0.11
Nodes (7): Api, EmptyJsonResponse, Result, TorrentIdOrHash, Hash, BitVFactory, NonPersistentBitVFactory

### Community 18 - "TorrentListItem"
Cohesion: 0.14
Nodes (23): STATE_ERROR, STATE_INITIALIZING, STATE_LIVE, STATE_PAUSED, TorrentListItem, CompactLayoutProps, LV(), OverviewTab() (+15 more)

### Community 19 - "StreamConnector"
Cohesion: 0.12
Nodes (11): with_timeout(), accept_with_handshake(), ConnectionKind, Socks, Tcp, Utp, IncomingHandshake, OutgoingHandshake (+3 more)

### Community 20 - "ApiError"
Cohesion: 0.11
Nodes (13): ApiError, ApiErrorKind, DhtDisabled, OtherAnyhow, OtherCore, OtherError, Text, TorrentNotFound (+5 more)

### Community 21 - "librqbit/src/lib.rs"
Cohesion: 0.07
Nodes (8): aframe!, DhtSessionConfig, SessionOptions, SessionPersistenceConfig, Json, Postgres, SUPPORTED_SCHEMES, ConnectionOptions

### Community 22 - "steps"
Cohesion: 0.06
Nodes (37): env, if, runs-on, steps, timeout-minutes, CARGO_PROFILE_DEV_DEBUG, FROST_VERIFY_UPGRADE, upgrade_from_1_0_0 (+29 more)

### Community 23 - "StorageFactory"
Cohesion: 0.09
Nodes (10): CustomStorageFactory, MmapFilesystemStorageFactory, SlowStorageFactory<U>, TimingStorageFactory<U>, WriteThroughCacheStorageFactory<U>, BoxStorageFactory, Middleware<U>, SF (+2 more)

### Community 24 - "torrents.rs"
Cohesion: 0.15
Nodes (26): ApiTorrentListOpts, ApiState, AddPeersResult, CreateTorrentOutput, Magnet, Torrent, h_add_peers(), h_create_torrent() (+18 more)

### Community 25 - "super"
Cohesion: 0.11
Nodes (7): test_the_defaulted_methods_reach_the_underlying_storage(), TimingStorage, TimingStorageFactory, Middleware, test_the_defaulted_methods_survive_boxing(), assert_forwards_defaults(), Probe

### Community 26 - "peers/mod.rs"
Cohesion: 0.24
Nodes (12): PeerRx, add_live_peer(), bitfield_completed_piece_by_piece_counts_as_seeder(), empty_bitfield(), full_bitfield(), full_bitfield_counts_as_seeder_and_is_uncounted_on_disconnect(), live_seeders(), make_peer_states() (+4 more)

### Community 27 - "window.smoke.mjs"
Cohesion: 0.18
Nodes (31): startSwarm(), binary, clickButton(), command(), execute(), getProcessId(), isMaximized(), openSession() (+23 more)

### Community 28 - "hash_id.rs"
Cohesion: 0.09
Nodes (5): Id, Id<N>, test_clone_to_owned_id20(), test_clone_to_owned_id32(), test_set_bit_range()

### Community 29 - "api.rs"
Cohesion: 0.12
Nodes (7): FileDetailsAttrs, ApiAddTorrentResponse, make_torrent_details(), torrent_file_mime_type(), TorrentDetailsResponse, TorrentDetailsResponseFile, TorrentListResponse

### Community 30 - "piece_tracker.rs"
Cohesion: 0.30
Nodes (16): AcquireRequest, make_default_file_priorities(), make_test_chunk_tracker(), make_test_file_infos(), peer(), test_complete_piece(), test_fail_piece_requeues(), test_into_chunks_requeues_inflight() (+8 more)

### Community 31 - "App"
Cohesion: 0.12
Nodes (25): App(), chooseTorrent(), commitRenameTag(), handleDeleteTag(), prepareSource(), submitNewTag(), togglePauseAll(), appendSample() (+17 more)

### Community 32 - "peer_info_reader/mod.rs"
Cohesion: 0.09
Nodes (4): Handler, HandlerLocked, read_metainfo_from_peer(), TorrentAndInfoBytes

### Community 33 - "read_buf.rs"
Cohesion: 0.15
Nodes (11): BUFLEN, can_read_long_metainfo_correctly(), advance!, as_slices!, read_handshake_written_as(), ReadBuf, test_read_buf_miri(), test_ringbuf_advance() (+3 more)

### Community 34 - "appearance.smoke.mjs"
Cohesion: 0.10
Nodes (15): checker, binary, command(), openSession(), runFile, tray(), trayScript, waitUntil() (+7 more)

### Community 35 - "upnp_server_adapter.rs"
Cohesion: 0.12
Nodes (13): create_torrent(), decode_id(), encode_id(), is_single_file_at_root(), Session, test_browse(), test_encode_id(), test_torrent_file_tree_flat() (+5 more)

### Community 36 - "http_api_types.rs"
Cohesion: 0.20
Nodes (3): InitialPeers, OnlyFiles, TorrentAddQueryParams

### Community 38 - "Peer"
Cohesion: 0.15
Nodes (8): Peer, PeerState, Connecting, Dead, Live, NotNeeded, Queued, PeerTx

### Community 39 - "TorrentStateLive"
Cohesion: 0.15
Nodes (3): TorrentStateLive, TorrentStateLocked, timeit()

### Community 40 - "torrent_state/mod.rs"
Cohesion: 0.06
Nodes (11): ManagedTorrent, ManagedTorrentLocked, ManagedTorrentOptions, ManagedTorrentState, Error, Initializing, Live, None (+3 more)

### Community 41 - "torrent_state/streaming.rs"
Cohesion: 0.11
Nodes (8): CurrentPiece, FileStream, map_io_err!, poll_try_io!, PER_STREAM_BUF_DEFAULT, StreamId, StreamState, TorrentStreams

### Community 42 - "BitV"
Cohesion: 0.08
Nodes (10): BitBox<u8, Msb0>, BitfieldFile, BitV, Box<dyn BitV>, DiskBackedBitV, DiskFlushRequest, older_background_snapshot_cannot_overwrite_synchronous_flush(), disabled_skips_mse_and_uses_single_connection() (+2 more)

### Community 43 - "package.json"
Cohesion: 0.14
Nodes (17): dependencies, lucide-react@^0.468.0, motion@^12.23.0, @radix-ui/react-dialog@^1.1.15, react@^19.1.0, react-dom@^19.1.0, @tauri-apps/api@~2.12.5, zustand@^5.0.8 (+9 more)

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
Nodes (14): a_long_recheck_does_not_hold_the_queue_lock(), Library, output(), Recheck, recheck_reads_disk_and_preserves_a_paused_selection(), remove_can_be_retried_after_a_session_write_failure_and_survives_restart(), remove_clears_recheck_error_even_without_journal(), require_ready() (+6 more)

### Community 49 - "postgres.rs"
Cohesion: 0.14
Nodes (3): PgBitfield, PostgresSessionStorage, TorrentsTableRecord

### Community 50 - "tauri.conf.json"
Cohesion: 0.07
Nodes (26): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+18 more)

### Community 51 - "ManagedTorrentShared"
Cohesion: 0.09
Nodes (4): MAX_FASTRESUME_CHECKS, TorrentStateInitializing, ManagedTorrentShared, TorrentMetadata

### Community 52 - "payload.rs"
Cohesion: 0.07
Nodes (9): accepts_normal_unicode_and_numbered_filenames(), is_regular_directory(), message(), deletion_preserves_unlisted_files_and_rejects_shared_files_before_removing_any(), deletion_prunes_empty_subdirectories_and_root_folder(), Payload, rejects_ambiguous_and_reserved_windows_components(), reserve_output() (+1 more)

### Community 53 - "startup_notifications.smoke.mjs"
Cohesion: 0.14
Nodes (20): addedIds, addHeldSwarm(), binary, closeSession(), command(), deleteTestKey(), driver, driverPort (+12 more)

### Community 54 - "DetailPane.tsx"
Cohesion: 0.13
Nodes (20): PeerStats, DetailPane(), DetailPaneContent(), DetailPaneContentProps, TabId, FilesTab(), formatSpeed(), PeerSortColumn (+12 more)

### Community 55 - "session_persistence/mod.rs"
Cohesion: 0.16
Nodes (4): deserialize_info_hash(), serialize_info_hash(), SerializedTorrent, SessionPersistenceStore

### Community 56 - "dh768.rs"
Cohesion: 0.14
Nodes (13): bytes_to_u768(), Dh768, DH_PRIME_HEX, generated_secret_is_nonzero(), matches_external_bigint_vectors(), powm(), powm_u(), prime() (+5 more)

### Community 57 - "TorrentStorage"
Cohesion: 0.08
Nodes (3): CustomStorage, WriteThroughCacheStorage<U>, TorrentStorage

### Community 58 - "watch.rs"
Cohesion: 0.07
Nodes (13): ApiRoot, check_response(), HttpApiClient, json_response(), AddTorrent, AddTorrent<'a>, TorrentFileBytes, Url (+5 more)

### Community 59 - "steps"
Cohesion: 0.08
Nodes (23): CARGO_PROFILE_DEV_DEBUG, CARGO_TERM_COLOR, jobs, windows, name, on, pull_request, push (+15 more)

### Community 60 - "live/mod.rs"
Cohesion: 0.10
Nodes (5): DEFAULT_PEER_REQUEST_WINDOW, FLUSH_BITV_EVERY_BYTES, format_peer_client_name(), TorrentStatePaused, FileStorage

### Community 61 - "Id20"
Cohesion: 0.09
Nodes (10): Id20, Id32, test_id32_truncate_for_dht_uses_first_20_bytes(), Result, Magnet, MagnetError, NoInfoHash, test_parse_magnet_v2() (+2 more)

### Community 62 - "path"
Cohesion: 0.09
Nodes (5): dummy_mmap(), MmapFilesystemStorage, OpenedMmap, FilesystemStorage, FilesystemStorageFactory

### Community 63 - "FileListInput.tsx"
Cohesion: 0.13
Nodes (20): react-icons, IconButton(), PlaylistButtonProps, PlaylistIconButton(), PlaylistLink(), PlaylistTextButton(), usePlaylistClipboard(), FileListInput() (+12 more)

### Community 64 - "handlers/streaming.rs"
Cohesion: 0.15
Nodes (6): h_dht_stats(), h_dht_table(), h_set_rust_log(), h_stream_logs(), h_torrent_stream_file(), StreamPathParams

### Community 65 - "transfers.ts"
Cohesion: 0.17
Nodes (18): lucide-react, inspectorStatus(), TransferInspector(), rate(), actions, designStatus(), TransferRow(), adjacentQueuePosition() (+10 more)

### Community 66 - "create_torrent_file.rs"
Cohesion: 0.15
Nodes (12): TorrentMetaV1Owned, choose_piece_length(), compute_info_hash(), create_torrent(), create_torrent_raw(), CreateTorrentOptions, CreateTorrentRawResult, CreateTorrentResult (+4 more)

### Community 67 - "peer_connection.rs"
Cohesion: 0.11
Nodes (10): MseMode, Disabled, Enabled, Forced, WriterRequest, Disconnect, Message, ReadChunkRequest (+2 more)

### Community 68 - "CompactSerialize"
Cohesion: 0.11
Nodes (6): CompactSerialize, CompactSerializeFixedLen, IpAddr, SocketAddr, SocketAddrV4, SocketAddrV6

### Community 69 - "locale.ts"
Cohesion: 0.15
Nodes (15): Appearance, defaultAppearance, english, Language, LanguageContext, translate(), useLocale(), bytesPerSecond() (+7 more)

### Community 70 - "slow.rs"
Cohesion: 0.12
Nodes (5): sleep_from_reader(), SlowStorage, SlowStorage<U>, SlowStorageFactory, test_the_defaulted_methods_reach_the_underlying_storage()

### Community 71 - "arc"
Cohesion: 0.06
Nodes (9): h_api_root(), make_api_router(), HttpApi, HttpApiOptions, simple_basic_auth(), make_webui_router(), Limit, Limits (+1 more)

### Community 72 - "InMemoryExampleStorage"
Cohesion: 0.15
Nodes (3): InMemoryExampleStorage, InMemoryExampleStorageFactory, InMemoryPiece

### Community 73 - "dht_utils.rs"
Cohesion: 0.16
Nodes (7): init_logging(), LOG_INIT, read_metainfo_from_dht(), read_metainfo_from_peer_receiver(), ReadMetainfoResult, ChannelClosed, Found

### Community 74 - "simulate_traffic.rs"
Cohesion: 0.13
Nodes (9): BASE_PORT, create_default_random_dir_with_torrents(), create_new_file_with_random_content(), create_one(), create_torrents(), FakeTorrent, generate_unique_torrent_name(), main() (+1 more)

### Community 75 - "AddTorrentDialog.tsx"
Cohesion: 0.22
Nodes (9): @tauri-apps/plugin-dialog@^2.4.0, @tauri-apps/plugin-dialog, AddTorrentDialog(), Details, droppedTorrent(), Preview, selectedFiles(), TorrentFile (+1 more)

### Community 76 - "listen.rs"
Cohesion: 0.14
Nodes (8): Id, DEFAULT_MAX_PENDING_INCOMING_HANDSHAKE_CHECKS, ListenerMode, TcpAndUtp, TcpOnly, UtpOnly, ListenerOptions, ListenResult

### Community 77 - "compact_ip.rs"
Cohesion: 0.12
Nodes (10): CompactIpAddr, CompactIpV4, CompactIpV6, CompactListInBufferOwned, CompactSocketAddr, CompactSocketAddr4, CompactSocketAddr6, SmallSlice (+2 more)

### Community 78 - "opened_file.rs"
Cohesion: 0.22
Nodes (7): check_pwrite_all_vectored(), File, OurFileExt, pwrite_all_unvectored(), test_pwrite_all_unvectored_past_2gib(), test_pwrite_all_vectored(), test_pwrite_all_vectored_past_2gib()

### Community 79 - "autostart.rs"
Cohesion: 0.17
Nodes (11): command(), enabled(), exact_path_and_background_argument_are_registered_separately(), key_name(), profile_hash(), qa_keys_are_deterministic_and_distinct(), read(), registry_error() (+3 more)

### Community 81 - "write_through_cache.rs"
Cohesion: 0.14
Nodes (8): CHUNK_SIZE, test_the_defaulted_methods_reach_the_underlying_storage(), WriteThroughCacheStorage, WriteThroughCacheStorageFactory, lengths(), NUM_PIECES, piece(), PIECE_LEN

### Community 82 - "tracing_subscriber_config_utils.rs"
Cohesion: 0.15
Nodes (7): Write, init_logging(), InitLoggingOptions, InitLoggingResult, LineBroadcast, Subscriber, Writer

### Community 85 - "library.ts"
Cohesion: 0.22
Nodes (9): libraryCounts(), LibraryFilter, LibrarySort, selectedTorrent(), sortValue(), visibleTorrents(), VisibleTorrentsOptions, Torrent (+1 more)

### Community 86 - "devDependencies"
Cohesion: 0.18
Nodes (11): devDependencies, autoprefixer@^10.4.20, postcss@^8.5.0, @tauri-apps/cli@^2.8.0, @types/react-dom@^19.1.0, vitest@^3.2.4, autoprefixer, @types/react-dom (+3 more)

### Community 87 - "LivePeerState"
Cohesion: 0.10
Nodes (8): IncomingConnectionResult, AlreadyActive, InflightRequest, LivePeerState, RemoveInflightRequestResult, Expected, LateCanceled, Unexpected

### Community 88 - "peer/stats/snapshot.rs"
Cohesion: 0.12
Nodes (9): backoff(), PeerCountersAtomic, PeerStats, PeerCounters, PeerStats, PeerStatsFilterState, All, Live (+1 more)

### Community 89 - "file_ops.rs"
Cohesion: 0.18
Nodes (3): FileOps, FileOps<'a>, update_hash_from_file()

### Community 91 - "LogLine.tsx"
Cohesion: 0.36
Nodes (7): JSONLogLine, Span, Fields(), LogLine, LogSpan(), SpanFields(), Line

### Community 92 - "OpenedFile"
Cohesion: 0.19
Nodes (3): OpenedFile, OpenedFileLocked, mark_file_sparse()

### Community 93 - "e2e_another_local_client.rs"
Cohesion: 0.33
Nodes (9): BINARY_SYMLINK, DEFAULT_LISTEN_ADDR, DEFAULT_OTHER_CLIENT_ADDR, OUTPUT_FOLDER, parse_listen_and_client_addr(), test_tcp_with_another_client(), test_utp_with_another_client(), test_with_another_client() (+1 more)

### Community 95 - "windows-tray.mjs"
Cohesion: 0.27
Nodes (8): nativeProfilePid(), runFile, runScript(), useNativeTray(), verifyNativeNotification(), [branch, sha, file, ...extra], git(), verify()

### Community 96 - "App.tsx"
Cohesion: 0.14
Nodes (12): control(), filters, SessionStats, Theme, ToastItem, attachLiquidGlassPointerTracking(), resetGlassVars(), SnowCanvas() (+4 more)

### Community 97 - "T"
Cohesion: 0.27
Nodes (6): Compact, Compact<T>, CompactListInBufferOwned<T>, test_same(), test_same_impl(), test_same_list_impl()

### Community 98 - "utils.rs"
Cohesion: 0.14
Nodes (5): SessionStats, AggregatePeerStatsAtomic, atomic_dec(), atomic_inc(), MAX

### Community 99 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, allowJs, checkJs, jsx, module, moduleResolution, noEmit, skipLibCheck (+4 more)

### Community 100 - "compilerOptions"
Cohesion: 0.15
Nodes (12): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, resolveJsonModule (+4 more)

### Community 102 - "trace"
Cohesion: 0.13
Nodes (6): spawn(), spawn_with_cancel(), AddIncomingPeerResult, Added, AlreadyActive, ConcurrencyLimitReached

### Community 103 - "dependencies"
Cohesion: 0.14
Nodes (14): lodash.debounce, lodash.sortby, react-virtuoso, @restart/ui, dependencies, lodash.debounce@^4.0.8, lodash.sortby@^4.7, react@^19 (+6 more)

### Community 104 - "peer_id.rs"
Cohesion: 0.14
Nodes (19): AzureusStyle, AzureusStyleKind, Deluge, LibTorrent, Other, QBittorrent, RQBit, Transmission (+11 more)

### Community 105 - "pathbuf"
Cohesion: 0.29
Nodes (3): FileInfo, iter_piece_priorities(), test_iter_piece_priorities()

### Community 106 - "@tauri-apps/api"
Cohesion: 0.24
Nodes (8): @tauri-apps/api, vitest, nextPendingSource(), subscribeToSources(), drain(), subscribeToTray(), fields, settings

### Community 107 - "ValidPieceIndex"
Cohesion: 0.13
Nodes (7): ValidPieceIndex, AcquireResult, NoneAvailable, Reserved, Stolen, InflightPiece, PieceTracker

### Community 109 - "hashset"
Cohesion: 0.43
Nodes (4): check(), completed_transfers_are_announced_once_until_removed(), show(), take_new()

### Community 110 - "playlist.rs"
Cohesion: 0.51
Nodes (5): build_playlist_content(), get_host(), h_global_playlist(), h_torrent_playlist(), torrent_playlist_items()

### Community 111 - "vite"
Cohesion: 0.33
Nodes (5): vite@^6.3.5, vite, @tailwindcss/vite, vite, @tailwindcss/vite@^4.1.18

### Community 114 - "@vitejs/plugin-react"
Cohesion: 0.33
Nodes (5): @vitejs/plugin-react@^4.4.0, @vitejs/plugin-react, @vitejs/plugin-react, @vitejs/plugin-react@^5, @vitejs/plugin-react

### Community 115 - "rqbit-web.tsx"
Cohesion: 0.15
Nodes (17): react-dom, react-dom@^19, react-dom, FileInput(), Footer(), FooterPiece(), Header(), APIContext (+9 more)

### Community 118 - "file_selection_is_reported_persisted_and_restored_after_a_save_error"
Cohesion: 0.36
Nodes (5): pending_rechecks(), bulk_controls_include_checking_torrents_and_are_idempotent(), file_selection_is_reported_persisted_and_restored_after_a_save_error(), profile_can_be_reopened_after_its_owner_exits(), starts_with_a_backup_of_an_unreadable_engine_session()

### Community 124 - "tailwindcss"
Cohesion: 0.40
Nodes (5): tailwindcss@^3.4.17, tailwindcss, tailwindcss, tailwindcss@^4.1.18, tailwindcss

### Community 125 - "other.rs"
Cohesion: 0.18
Nodes (3): h_resolve_magnet(), Timeout, Timeout<DEFAULT_MS, MAX_MS>

### Community 126 - "@types/react"
Cohesion: 0.40
Nodes (5): @types/react@^19.1.0, @types/react, @types/react, @types/react@^19, @types/react

### Community 127 - "typescript"
Cohesion: 0.40
Nodes (5): typescript@~5.8.3, typescript, typescript, typescript@^5.3.2, typescript

### Community 128 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, tauri, test

### Community 132 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, dev:mock, preview

### Community 133 - "ChunkMarkingResult"
Cohesion: 0.29
Nodes (4): ChunkMarkingResult, Completed, NotCompleted, PreviouslyCompleted

### Community 134 - "stream_connect.rs"
Cohesion: 0.14
Nodes (5): SocksProxyConfig, StreamConnectorArgs, test_parse_socks5(), test_parse_socks5h(), test_parse_with_password()

### Community 138 - "librqbit"
Cohesion: 0.67
Nodes (3): frost, librqbit, librqbit-core

## Knowledge Gaps
- **137 isolated node(s):** `frost`, `Running`, `Stopping`, `Stopped`, `Up` (+132 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 841 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **44 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `CompactSerialize` connect `CompactSerialize` to `Slice`, `compact_ip.rs`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `TorrentStateLive` (e.g. with `.live()` and `.live_wait_initializing()`) actually correct?**
  _`TorrentStateLive` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `frost`, `Running`, `Stopping` to the rest of the system?**
  _137 weakly-connected nodes found - possible missing edges._
- **Should `mse/mod.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.05420054200542006 - nodes in this community are weakly interconnected._
- **Why does `Error` connect `Error` to `read_buf.rs`, `torrent_metainfo.rs`, `peer_connection.rs`, `context`, `watch.rs`, `trace`, `stream_connect.rs`, `session.rs`, `opened_file.rs`, `Lengths`, `tracing_subscriber_config_utils.rs`, `librqbit/src/error.rs`, `librqbit/src/lib.rs`, `peers/mod.rs`, `live/mod.rs`, `Id20`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `desktop.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.05874125874125874 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `App.tsx`, `transfers.ts`, `modal-context.tsx`, `locale.ts`, `api-types.ts`, `dependencies`, `ActionBar.tsx`, `AddTorrentDialog.tsx`, `package.json`, `webui/package.json`, `TorrentListItem`, `rqbit-web.tsx`, `DetailPane.tsx`, `LogLine.tsx`, `FileListInput.tsx`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._