# Graph Report - Тор  (2026-12-01)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 339 nodes · 608 edges · 17 communities (11 shown, 6 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 13

## God Nodes (most connected - your core abstractions)
1. `Library` - 24 edges
2. `startSwarm()` - 13 edges
3. `add_bytes()` - 12 edges
4. `parse_id()` - 12 edges
5. `App()` - 11 edges
6. `compilerOptions` - 11 edges
7. `inspect_bytes()` - 10 edges
8. `execute()` - 9 edges
9. `@tauri-apps/api` - 9 edges
10. `TransferRow()` - 8 edges

## Surprising Connections (you probably didn't know these)
- `recheck_reads_disk_and_preserves_a_paused_selection()` --calls--> `add_bytes()`  [INFERRED]
  src-tauri/src/transfer/actions.rs → src-tauri/src/transfer.rs
- `recheck_reads_disk_and_preserves_a_paused_selection()` --calls--> `parse_id()`  [INFERRED]
  src-tauri/src/transfer/actions.rs → src-tauri/src/transfer.rs
- `control()` --calls--> `runWindowAction()`  [EXTRACTED]
  src/App.tsx → src/windowActions.ts
- `run()` --calls--> `transferRequest()`  [EXTRACTED]
  src/TransferRow.tsx → src/transfers.ts
- `save()` --calls--> `saveQueueSettings()`  [EXTRACTED]
  src/QueueSettingsDialog.tsx → src/queueSettings.ts

## Import Cycles
- 1-file cycle: `src-tauri/src/transfer.rs -> src-tauri/src/transfer.rs`
- 1-file cycle: `src-tauri/src/main.rs -> src-tauri/src/main.rs`

## Communities (17 total, 6 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.08
Nodes (33): accepts_normal_unicode_and_numbered_filenames(), add_bytes(), add_magnet(), add_torrent(), bulk_controls_include_checking_torrents_and_are_idempotent(), inspect_bytes(), inspect_torrent(), is_regular_directory() (+25 more)

### Community 1 - "Community 1"
Cohesion: 0.09
Nodes (32): lucide-react@^0.468.0, vitest@^3.2.4, lucide-react, react, @tauri-apps/api, @tauri-apps/plugin-dialog, vitest, AddTorrentDialog() (+24 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (3): message(), deletion_preserves_unlisted_files_and_rejects_shared_files_before_removing_any(), Payload

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (40): dependencies, motion@^12.23.0, @radix-ui/react-dialog@^1.1.15, react@^19.1.0, react-dom@^19.1.0, @tauri-apps/api@^2.8.0, @tauri-apps/plugin-dialog@^2.4.0, zustand@^5.0.8 (+32 more)

### Community 4 - "Community 4"
Cohesion: 0.11
Nodes (21): encode(), message(), peerId, protocol, startSwarm(), binary, clickButton(), command() (+13 more)

### Community 5 - "Community 5"
Cohesion: 0.08
Nodes (25): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+17 more)

### Community 6 - "Community 6"
Cohesion: 0.17
Nodes (9): qa_tray_action(), report(), run_tray_action(), setup(), show_window(), shutdown(), main(), only_main_window_is_hidden_on_close() (+1 more)

### Community 7 - "Community 7"
Cohesion: 0.11
Nodes (18): CARGO_PROFILE_DEV_DEBUG, CARGO_TERM_COLOR, jobs, windows, name, on, pull_request, push (+10 more)

### Community 8 - "Community 8"
Cohesion: 0.15
Nodes (12): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, resolveJsonModule (+4 more)

### Community 9 - "Community 9"
Cohesion: 0.36
Nodes (5): Library, output(), Recheck, recheck_reads_disk_and_preserves_a_paused_selection(), require_ready()

### Community 10 - "Community 10"
Cohesion: 0.46
Nodes (6): bytesPerSecond(), QueueFields, saveQueueSettings(), Settings, QueueSettingsDialog(), save()

## Knowledge Gaps
- **1 isolated node(s):** `frost`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 121 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Library` connect `Community 0` to `Community 9`, `Community 2`, `Community 6`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `parse_id()` (e.g. with `.apply_recheck()` and `.recheck()`) actually correct?**
  _`parse_id()` has 6 INFERRED edges - model-reasoned connections that need verification._
- **What connects `frost` to the rest of the system?**
  _1 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.07894736842105263 - nodes in this community are weakly interconnected._
- **Why does `@tauri-apps/api` connect `Community 1` to `Community 10`, `Community 3`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.08653061224489796 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Community 1` to `Community 10`, `Community 3`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._