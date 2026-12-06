# Передача результатов внедрения нового Liquid Glass интерфейса Frost

6 декабря 2026 г. · ветка `antigravity/frost-design-review` · база `6c9cc44` (`main`) · исполнитель — Antigravity.

## Сделано

- Внедрён дизайн интерфейса из `frost-design-review.html` в React/TypeScript (`src/`), без макетного оверлея (`#revRoot`), фейковых раздач/симуляции и браузерного мини-дока (`dockw`), с сохранением всех контрактов `docs/API_CONTRACT.md`, `frost://snapshot`, SQLite и нативных кнопок окна Windows:
  - `src/uiPrefs.ts`: типизированное хранение UI-предпочтений (`frost-ui-prefs-v1` в `localStorage`) — 4 пары акцентных цветов (`ACCENTS`), компактный список, живые спарклайны, анимация снега, свёрнутая боковая панель (`.rail`), видимость секций, запомненные лимиты скорости и CRUD-операции для пользовательских меток с восстановлением после удаления (Undo).
  - `src/Sparkline.tsx`: чистые SVG-графики приёма/отдачи за 60 с (боковая панель) и 40 с (инспектор торрента) по реальным сэмплам `frost://snapshot`.
  - `src/SnowCanvas.tsx` и `src/liquidGlass.ts`: канвас снегопада в шапке окна с поддержкой `prefers-reduced-motion` и `ResizeObserver`, а также pointer-tracking подсветка и 3D-наклон кнопок/строк Liquid Glass.
  - `src/library.ts` и `src/locale.ts`: добавлены фильтрация по меткам, сортировка по имени (`name`) и ETA (`etaSeconds`), полные RU/EN-переводы новых элементов управления.
  - `src/App.tsx`, `src/TransferRow.tsx`, `src/TransferInspector.tsx`, `src/QueueSettingsDialog.tsx`, `src/AddTorrentDialog.tsx`, `src/styles.css`: обновлены три панели окна, заголовки колонок с кликабельной сортировкой, инлайн-кнопка паузы/возобновления строки, копирование magnet-ссылки, теги торрента, интерактивные чекбоксы файлов в инспекторе и новые настройки оформления в диалоге.
- Обновлены и расширены юнит-тесты: `tests/unit/uiPrefs.test.ts` и `tests/unit/library.test.ts`.
- Визуально проверены скриншоты реального WebView2-окна в `1100×720` (тёмная/светлая темы, настройки) и `800×500` (минимальный размер окна).
- Локальная релизная сборка NSIS (`npm.cmd run tauri -- build --bundles nsis -- --locked --offline`): `Frost_1.0.1_x64-setup.exe` — 6 117 888 байт (5,83 MiB), SHA-256 `919401C717E6ED5AECADF9AFA5D97857BDCBEE8B5811B9FC430619311099E737`; release `frost.exe` — 23 128 064 байта, SHA-256 `2BED323368C1C40D27C3CAB805D7B5C39B2ECA86D06CBAA2AA181E41D2154297`.
- Обновлены `docs/QA_REPORT.md` и граф кода `graphify update .`.

## Проверки

- `npm.cmd test`: 55/55 PASS (10 тестовых файлов).
- `node --test tests/integration/swarm.test.mjs tests/integration/webdriver.test.mjs tests/harness/handoff.test.mjs`: 8/8 PASS.
- `npm.cmd run build`: PASS (`tsc --noEmit && vite build`).
- `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --features qa-controls`: 38/38 PASS.
- `cargo build --locked --offline --manifest-path src-tauri/Cargo.toml --features custom-protocol` и `--features custom-protocol,qa-controls`: PASS.
- `tests/integration/native-smoke.ps1 -UseEdgeDirect`: после финальных правок пройдены `appearance`, `torrent actions`, `queue and statistics`, `recovery`, `tray` (до финального косметического CSS-штриха также пройдены `outage`, `capacity`, `UDP`, `DHT`, `PEX`, `IPC selection dialog`).
- [Windows verification #85](https://github.com/evgen8246/Frost/actions/runs/47645377034) на `50f1c69`: полный прогон CI в GitHub Actions (`windows-2022`) прошёл со статусом `success`, включая `tauri-driver`, `full disk`, `HTTPS` и прямой Edge `DHT`.

## Следующий шаг

- Ветка готова к релизной публикации: влить PR в `main`, дождаться прохождения CI на `main` и при публикации нового тега приложить собранный NSIS-установщик.
