# Передача задачи: усиление безопасности Frost (antigravity/security-hardening)

- **Дата:** 2026-12-08
- **Issue / PR:** отдельная Issue на GitHub не создавалась (работа по прямому запросу владельца); PR в `main` ещё не открыт.
- **Ветка:** `antigravity/security-hardening`
- **База:** `main` (`6365c62`)
- **Предыдущий исполнитель:** Antigravity (запись в ветку остановлена)
- **Статус передачи:** передаётся следующему исполнителю (ветка свободна для приёма; после приёма при необходимости заведите/привяжите Issue и подтвердите приём).
- **Зависимости:** нет открытых блокирующих PR.

## Сделанное и изменённые файлы

- [src-tauri/src/transfer.rs](../../src-tauri/src/transfer.rs)
  - Добавлена `is_local_disk_path` (только абсолютные локальные дисковые пути `Prefix::Disk` / `Prefix::VerbatimDisk` без `..`; отклоняет UNC `\\server\share`, `\\?\UNC\...`, device-пути `\\.\...`).
  - `read_source` и `reserve_output` переведены на `is_local_disk_path`; в `read_source` на Windows файл `.torrent` открывается с `FILE_FLAG_OPEN_REPARSE_POINT` и отклоняются reparse points (`FILE_ATTRIBUTE_REPARSE_POINT`).
  - Добавлена SSRF-валидация трекеров `validate_tracker_url` и `validate_torrent_trackers` (разрешены только `http`/`https`/`udp`; вне QA-режима `qa-controls` + `FROST_PROFILE_DIR` блокируются `localhost`, loopback, link-local `169.254.0.0/16` / `fe80::/10`, частные подсети, CGNAT `100.64.0.0/10`, unspecified/multicast).
  - В `magnet_url_with_policy` дополнительно вырезаются параметры `ws`, `xs`, `as` (помимо `so`) и проверяются все `tr`.
  - IPC-команды (`list_torrents`, `get_session_stats`, `pause_torrent`, `resume_torrent`, `qa_peer_port`, `remove_torrent`, `recheck_torrent`, `inspect_torrent`, `get_torrent_details`, `set_file_priority`, `open_download_folder`, `add_torrent`, `add_magnet`) ограничены окном `"main"` через `desktop::require_window`.
  - Добавлены юнит-тесты для локальных путей и SSRF-валидации трекеров.
- [src-tauri/src/sources.rs](../../src-tauri/src/sources.rs)
  - `Launch::parse` использует `crate::transfer::is_local_disk_path`, чтобы игнорировать UNC/device/traversal аргументы `.torrent`.
  - `take_pending_sources` ограничен окном `"main"`.
  - Добавлен юнит-тест `ignores_unc_and_traversal_torrent_arguments`.
- [src-tauri/src/transfer/queue.rs](../../src-tauri/src/transfer/queue.rs)
  - `Settings::validate` использует `super::is_local_disk_path` для `download_dir` + добавлен тест на отклонение UNC/device путей.
  - `save_settings`, `set_speed_limits`, `set_theme`, `move_torrent` ограничены окном `"main"`; `get_settings` разрешён для `"main"` и `"tray"`.
- [src-tauri/src/desktop.rs](../../src-tauri/src/desktop.rs)
  - Добавлены `allowed_window_label` и `require_window` (+ юнит-тест `window_label_guard_allows_only_listed_windows`).
  - `shutdown` ограничен окном `"main"`, `tray_menu_action` — окном `"tray"`.
- [src-tauri/tauri.conf.json](../../src-tauri/tauri.conf.json)
  - В CSP добавлено `form-action 'none'`.

## Решения и причины

- Вне QA-режима (`qa-controls` + `FROST_PROFILE_DIR`) локальные/частные трекеры блокируются, но в QA-режиме loopback (`127.0.0.1`) оставлен разрешённым, чтобы не ломать нативные интеграционные тесты (`tests/integration/swarm.mjs`, `window.smoke.mjs` и др.).
- В `validate_tracker_url` разбор IP/домена выполнен через `parsed.host_str()` и `IpAddr::parse` (после снятия `[` `]` для IPv6), поскольку `tauri::Url` — это тип `url::Url`, а не модуль.
- `style-src 'unsafe-inline'` в CSP сохранён, так как React-компоненты (включая `TrayMenu.tsx` и Frosted Glass) используют inline-стили.

## Проверки и среда

- **Среда:** Windows (без установленного `cargo`/`rustc`, с Node.js и `npm.cmd`).
- **Локально на `6f3fce5`:**
  - `node --test tests/harness/handoff.test.mjs`: 1/1 пройдено.
  - `node --test tests/integration/swarm.test.mjs tests/integration/webdriver.test.mjs`: 7/7 пройдено.
  - `npm test` (`vitest run`): 10 файлов, 56/56 пройдено.
  - `npm run build` (`tsc --noEmit && vite build`): успешно.
  - `npm audit`: 0 уязвимостей в prod-зависимостях; 3 уязвимости в dev-зависимости `vitest` (`tinypool`, `@vitest/mocker`, исправление требует обновления `vitest` до 5.x — не применялось).
- **Rust / CI:**
  - Локально `cargo test` не запускался (нет Rust toolchain).
  - Прогон CI `47897347344` на `6f3fce5` упал на `cargo test` из-за ошибочного `tauri::Url::Host` (лог недоступен без авторизации GitHub API).
  - Исправление отправлено в коммите `1ad44ef`; статус CI для `1ad44ef` не удалось проверить из-за исчерпания лимита неавторизованных запросов к GitHub API.

## Незавершённое и следующий шаг

1. Забрать ветку `antigravity/security-hardening` (`git fetch origin refs/heads/antigravity/security-hardening:refs/remotes/origin/antigravity/security-hardening`) и проверить статус CI для `1ad44ef` (и нового коммита с этой записью) либо прогнать локально:
   - `cargo test --locked --manifest-path src-tauri/Cargo.toml`
   - `cargo build --locked --features custom-protocol,qa-controls --manifest-path src-tauri/Cargo.toml`
   - нативные сценарии `tests/integration/native-smoke.ps1`.
2. При необходимости выполнить аудит Rust-зависимостей (`cargo audit` / `Cargo.lock` + `vendor/librqbit`) и решить с владельцем, нужно ли обновлять dev-зависимость `vitest`.
3. После прохождения CI и независимого ревью открыть PR в `main` для одобрения владельцем.

## Состояние передачи и активные процессы

- Активных фоновых задач и субагентов нет. Запись в ветку `antigravity/security-hardening` со стороны текущего агента прекращена.
