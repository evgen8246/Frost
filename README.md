# Frost

Frost разрабатывается как торрент-клиент для Windows 10/11 x64 на Rust, Tauri 2 и React. В текущей сборке можно выбрать локальный `.torrent`, загрузить его содержимое через librqbit и следить за прогрессом. Кнопки в карточке позволяют приостановить и возобновить передачу или убрать запись из списка, сохранив файлы.

Перед запуском загрузки можно выбрать файлы и папку назначения. По умолчанию файлы сохраняются в папке `Frost` внутри системной папки «Загрузки». У каждого торрента отдельный каталог с infohash в имени. При конфликте имён Frost создаёт новый каталог с числовым суффиксом. После перезапуска Frost восстанавливает библиотеку, скачанные части и состояние паузы. Поиск пиров работает через указанные в торренте трекеры.

Файл `.torrent` можно перетащить в окно. Для magnet-ссылки нажмите **Magnet**, вставьте ссылку и откройте предпросмотр. Frost принимает magnet с идентификатором BitTorrent v1. Для ссылок без трекера поиск пиров выполняется через DHT.

Крестик скрывает окно, а передачи продолжаются. Через значок Frost в области уведомлений можно снова открыть окно, добавить торрент, приостановить или возобновить все передачи. Для завершения работы выберите **Выйти из приложения**.

## Скачать Frost 1.1.4

Frost 1.1.4 для Windows 10/11 x64: дизайн Liquid Glass со скруглёнными углами `16 px` (и `8 px` DWM Acrylic в режиме «Только матовое стекло»), встроенным редактором матового стекла в настройках, меню трея в стиле клиента, пофайловыми прогресс-барами и кнопкой паузы на каждом файле. [Установщик NSIS](https://github.com/evgen8246/Frost/releases/download/v1.1.4/Frost_1.1.4_x64-setup.exe) · [SHA-256](https://github.com/evgen8246/Frost/releases/download/v1.1.4/Frost_1.1.4_x64-setup.exe.sha256) · [GitHub Release](https://github.com/evgen8246/Frost/releases/tag/v1.1.4)

## Сборка

Понадобятся Node.js 22 или новее с npm, Rust stable для `x86_64-pc-windows-msvc`, Visual Studio Build Tools с компонентом «Разработка классических приложений на C++», Windows SDK и Microsoft Edge WebView2 Runtime. Для первой сборки нужен доступ к реестрам npm и Cargo и к инструментам упаковки Tauri.

```powershell
npm ci
npm run tauri dev
```

Для сборки приложения со встроенным интерфейсом выполните следующие команды.

```powershell
npm run build
cargo build --locked --features custom-protocol --manifest-path src-tauri/Cargo.toml
```

По умолчанию исполняемый файл появится в `src-tauri/target/debug/frost.exe`. Если задан `CARGO_TARGET_DIR`, используйте каталог `debug` внутри него.

Для сборки NSIS-установщика выполните следующую команду.

```powershell
npm run tauri -- build --bundles nsis -- --locked
```

По умолчанию установщик сохраняется в `src-tauri/target/release/bundle/nsis/`.

## Проверки

```powershell
npm test
node --test tests/integration/swarm.test.mjs tests/integration/webdriver.test.mjs
npm run build
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

Для сквозной проверки окна запустите `tauri-driver --native-driver <путь-к-msedgedriver.exe>` и в отдельной консоли выполните `node tests/integration/window.smoke.mjs <путь-к-frost.exe>`. Версия Edge WebDriver должна соответствовать установленному WebView2.

Для проверки загрузки задайте `FROST_PROFILE_DIR` равным абсолютному пути к новому временному каталогу перед запуском драйвера. Передайте тот же путь вторым аргументом `window.smoke.mjs`. Тест приостановит загрузку с локального сида, перезапустит Frost, возобновит загрузку, удалит запись и проверит SHA-256 обоих файлов.

[Спецификация](docs/SPEC.md) · [План итераций](docs/ROADMAP.md) · [Архитектура](docs/ARCHITECTURE.md) · [Контракт IPC](docs/API_CONTRACT.md) · [Критерии приёмки](docs/ACCEPTANCE_CRITERIA.md) · [Результаты проверки](docs/QA_REPORT.md)

## Совместная разработка

Начните с [AGENTS.md](AGENTS.md) и [контекста проекта](docs/PROJECT_CONTEXT.md). Выберите [Issue](https://github.com/evgen8246/Frost/issues), проверьте рабочую ветку и прочтите последнюю [передачу](docs/handoffs/README.md). [История выпусков](CHANGELOG.md) · [Известные проблемы](docs/KNOWN_ISSUES.md)
