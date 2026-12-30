# Результаты проверки Frost

## №25 · Проверка установщика 30 декабря 2026 года

Контроль Q01–Q03 на Windows 11 Pro 26300, EXE 81b3004, `installed-resources.ps1 -Binary <exe>` из 77367a9, завершился с кодом 0. Пять запусков: 1153, 1104, 1010, 1059 и 1076 мс. Пик частной резидентной памяти 133 320 704 байт, CPU 0,00% по округлённому замеру. Превышение Q02 из предыдущей серии не повторилось. [Текущая проверка ВМ](https://github.com/evgen8246/Frost/actions/runs/52773858224) запущена на 77367a9 с `include_capacity=false` и `upgrade_from_1_0_0=false`.

По решению владельца отдельная проверка нативного меню трея исключена из стандартной приёмки Windows 11. Восстановление и настройки интерфейса проверяются диагностической сборкой. Отдельный сценарий миграции с 1.0.0 сохраняет свой путь выхода и включается вручную.

Повтор на Windows 11 Pro 26300 с EXE 81b3004, `installed-resources.ps1 -Binary <exe>` из 06f73c5. Q01 прошёл в этой серии: 1101, 1152, 1146, 1120 и 1044 мс. Создание процесса заняло 5–35 мс, возврат Start-Process 8–39 мс. Q02 не прошёл: пик частной резидентной памяти 225 693 696 байт при лимите 150 000 000. CPU 0,00%. В предыдущей локальной серии Q02 прошёл, превышение требует воспроизведения.

В 68d63e2 проверка трея уточняет поиск кнопки скрытых значков для русского и английского интерфейса. Локальный recovery всё ещё остановился при поиске значка Frost. В гостевой проверке перед подбором EdgeDriver обновляется WebView2 Evergreen. [Прогон Windows 11 без capacity](https://github.com/evgen8246/Frost/actions/runs/52773448159) запущен. Синтаксис обоих PowerShell-скриптов и git diff --check проверены.

Контрольное сравнение на Windows 11 Pro 26300 с EXE из опубликованного установщика 1.1.12 и кандидатом 81b3004, без установки, команда `installed-resources.ps1 -Binary <exe>`. Получены 4076, 1321, 1239, 1244, 1074 мс для стабильной версии и 1125, 1191, 1142, 1137, 1029 мс для кандидата, запущенного вторым. Первый запуск стабильной версии: окно 2990 мс, React сообщил о готовности через 698 мс от Rust main. Порядок запуска мог повлиять на кэш. Предыдущее превышение кандидата остаётся в отчёте. В тест добавлены отдельные замеры создания процесса и возврата Start-Process. Порог Q01 сохранён.

Сборка 81b30042f05d8fc9f4878bc362944f263dd96f5d. [Windows 11 guest acceptance](https://github.com/evgen8246/Frost/actions/runs/52762997780) с `include_capacity=false` и `upgrade_from_1_0_0=false` завершилась ошибкой. NSIS x64 занимает 6 984 951 байт, SHA-256 `E2E3B7F8E0458194D453C6D0E77C2105A6CB6B197AF094C07EF9041D613319DD`. Хеш скачанного установщика совпал.

| Среда и проверка | Результат |
| --- | --- |
| Windows 11 Enterprise Evaluation 26300.9457, 3 vCPU, 6 ГБ, WebView2 и EdgeDriver 152.0.4191.66 | Q09 пройден. Обработчики torrent и magnet с закрытым и открытым клиентом прошли. WebDriver не создал сессию (DevToolsActivePort), автозапуск и часть сценариев заблокированы. |
| Q01, `installed-resources.ps1 -Binary <exe>` | ВМ — 8470, 4212, 2564, 1489, 2245 мс. Windows 11 Pro 26300, 16 логических процессоров, EXE из того же NSIS без установки — 3082, 1109, 1026, 1338, 1184 мс. Обе серии не прошли порог 3000 мс. Пик частной резидентной памяти 139 456 512 и 118 534 144 байт соответственно, CPU в простое 0,00% по округлённым замерам. |
| Windows 11 Pro, WebView2 и EdgeDriver 159.0.4402.78, `native-smoke.ps1 -Binary <exe> -Edge <driver> -UseEdgeDirect -UseGuestDriver` | На релизном EXE прошёл `-Cases appearance`. Без `-UseNativeTray` команды QA для recovery и magnet отклонены. Первый torrent actions не дождался диалога удаления. С ожиданием доступной кнопки и `-UseNativeTray -Cases 'torrent actions',magnet,recovery` первые два прошли. Recovery не нашёл значок, после вызова InvokePattern нашёл его, но не нашёл пункт выхода. Нативное меню требует проверки. |
| Та же команда на диагностическом EXE, `-Cases recovery,'queue and statistics',tray` | 3/3 через QA-команды. После выхода и смены PID загрузка продолжилась с 50%, SHA-256 двух файлов совпали. |

Правки тестов закреплены в da20abf. Проверки выполнялись по мере правок. Независимые ревью и разбор журналов QA проведены. `node --check tests/integration/window.smoke.mjs` и `git diff --check` прошли. Тяжёлый сценарий не запускался. Релизная приёмка открыта.

## Рефакторинг №25 · техническая приёмка

Ветка `refactor/frost-architecture`, база `4f5c8ce` (1.1.12). Формат IPC, версия программы и схема данных сохранены. Результаты относятся к коду ветки. Решения о слиянии и выпуске остаются за владельцем.

| Этапы | Проверка и результат |
| --- | --- |
| 1–3. Аудит, границы и IPC | На Windows в ddb5712 анализ импортов TypeScript через Compiler API охватил 52 файла. Без явных import type циклов нет. Единственный динамический импорт ведёт в previewMock. Файл events.ts используется только для типов. `node scripts/check-ipc.mjs` сверил 25 команд и 5 событий. Временные подмены в памяти воспроизвели пропуск, лишнюю строку, дубликат и неверное окно. Проверка отклонила все четыре варианта, исходный контракт прошёл. |
| 4–6. Сессия, хранилище, файлы | [Проверка управления очередью](https://github.com/evgen8246/Frost/actions/runs/52525005929), [журнал добавления](https://github.com/evgen8246/Frost/actions/runs/52594073709), [отмена перепроверки](https://github.com/evgen8246/Frost/actions/runs/52596084369) и [выбор файлов](https://github.com/evgen8246/Frost/actions/runs/52599458922) прошли. Rust-тесты проверяют блокировку профиля, повторную остановку, восстановление очереди и сохранность посторонних и исключённых файлов. |
| 7–11. Движок и оболочка | [Параллельный предпросмотр и повтор после таймаута](https://github.com/evgen8246/Frost/actions/runs/52601323287) и [добавление раздачи](https://github.com/evgen8246/Frost/actions/runs/52603515311) прошли. Запуски Windows, смена подписки, тема и подписанное обновление описаны ниже. |
| 12. Откат кода | На Windows в отдельном индексе Git для 19 коммитов от 675459d до 4f5c8ce выполнены `git read-tree`, обратное применение каждого diff через `git apply --cached --reverse` и сверка `git write-tree` с деревом родителя. Все деревья совпали. Основная ветка и рабочие файлы не менялись. |

Первый [прогон отката ddb5712](https://github.com/evgen8246/Frost/actions/runs/52758877158) подтвердил состояние профиля в обеих сборках, затем не нашёл кнопку удаления. Из-за нового порядка очереди выбранная строка исчезла при удалении первой раздачи. По контракту `selectedTorrent` для отсутствующего ID возвращает `undefined`. В 675459d сценарий явно выбирает оставшуюся строку и дожидается её панели действий. Код приложения не менялся.

[Повторный Windows CI 675459d](https://github.com/evgen8246/Frost/actions/runs/52760568929) прошёл на windows-2022. Выполнены npm test, npm run build, cargo test --locked --manifest-path src-tauri/Cargo.toml (65 + 3 теста), сборки и короткие нативные сценарии. Маркер `[verify-rollback]` в сообщении последнего коммита при push включает дополнительный прогон native-smoke.ps1 -Cases recovery. Базовая сборка 4f5c8ce создала тестовый профиль. Сборка 675459d открыла копию state и изменила порядок очереди. После возврата к 4f5c8ce сохранились новый порядок, светлая тема, ручная пауза и выбор файлов. Обе сборки использовали одни и те же тестовые файлы. В обычном сценарии и после отката загрузка продолжилась с 50%, SHA-256 обоих файлов совпали с эталонами.

Проверены диагностические сборки с qa-controls. Это проверка совместимости профиля, без понижения версии установщиком. Тяжёлый сценарий capacity и полная проверка выпуска на Windows 11 не запускались.

## Рефакторинг №25 · обновления

- Windows, 218cc55. Пройдены `tsc --noEmit`, `node scripts/check-ipc.mjs` и пять тестов `vitest.cmd run tests/unit/updates.test.ts`. До получения версии интерфейс показывает максимум 99%. Сообщения предыдущей загрузки после ошибки не меняют состояние повторной проверки.
- [Windows CI 218cc55](https://github.com/evgen8246/Frost/actions/runs/52756951406) на windows-2022. Прошли 65 + 3 теста `cargo test --locked --manifest-path src-tauri/Cargo.toml`. Локальный сервер воспроизвёл ответы 302 без перенаправления, 206, 403, 503, некорректный JSON и успешную проверку после ошибок. Проверены прогресс по частям, отказ при изменении подписанных данных или заявленной версии.
- Для повторения на чистом GitHub-hosted Windows нужен push с маркером `[verify-updater]` в сообщении последнего коммита, публичный ключ и доступ к подписанному релизу новее 1.1.9. Сценарий `tests/integration/update.smoke.ps1` установил тестовую сборку ветки с номером 1.1.9, нажал «Проверить обновления» и «Сохранить и перезапустить». Установилась опубликованная версия 1.1.12, PID изменился с 2892 на 5800, в новом окне доступна кнопка настроек. Запуск сценария вне временного runner отклонён до вызова установщика. Установка при обычном выходе без запроса перезапуска здесь не проверялась. Нагрузка capacity отключена.

## Рефакторинг №25 · запуск из Windows

- На Windows прошли node --check tests/integration/window.smoke.mjs, node scripts/check-ipc.mjs и vitest.cmd run tests/unit/pendingSources.test.ts (7 из 7) для 57f6e13. [Первый CI](https://github.com/evgen8246/Frost/actions/runs/52752092690) не дождался диалога при передаче magnet через WebDriver. На 377e811 [сценарий из трея прошёл](https://github.com/evgen8246/Frost/actions/runs/52753579971), но запуск нативной проверки остановился из-за двух путей к node.exe. В 7035cde сценарий выбирает первый исполняемый файл из PATH.
- [Windows CI 7035cde](https://github.com/evgen8246/Frost/actions/runs/52754850315) прошёл на windows-2022. Команда cargo test --locked --manifest-path src-tauri/Cargo.toml прошла 64 + 3 теста, включая приём ссылки во время настройки. В associations.smoke.ps1 -Binary процесс 5220 открыл .torrent и принял magnet, процесс 7548 открыл magnet и принял .torrent. До подтверждения magnet превью не появилось.
- В native-smoke.ps1 -Cases magnet скрытое окно вернулось с тем же PID, до согласия обращений к тестовому трекеру не было, скачан только выбранный файл. При холодном запуске сетевые запросы отдельно не измеряли. Регистрацию ассоциаций установщиком и capacity не проверяли.

## Рефакторинг №25 · состояние интерфейса и тема

- Windows, a2fd846. Команда `vitest run tests/unit/pendingSources.test.ts tests/unit/snapshotSubscription.test.ts` прошла 16 проверок. При смене подписки внутри окна сохраняется порядок входящих ссылок. [Windows CI](https://github.com/evgen8246/Frost/actions/runs/52607492457) прошёл.
- Windows, b7556be. Прошли `tsc --noEmit` и 32 теста команды `vitest run tests/unit/uiPrefs.test.ts tests/unit/queueSettings.test.ts tests/unit/locale.test.ts`. [Windows CI](https://github.com/evgen8246/Frost/actions/runs/52750387835) прошёл на windows-2022. Сценарий appearance проверил английскую подпись, синхронизацию переключателей, сохранение обеих тем через get_settings и восстановление светлой темы после перезапуска. После перезапуска проверены DOM и профиль. Сценарий capacity пропущен.

## Frost 1.1.12

- [Windows CI](https://github.com/evgen8246/Frost/actions/runs/52379728660) подтвердил проверку IPC, нативные сценарии WebView2 и паузу последнего выбранного файла.
- [Релизный workflow](https://github.com/evgen8246/Frost/actions/runs/52381143015) собрал NSIS и подписал пакет обновления. SHA-256 опубликованного EXE — 545cb49eb8ae5ca26b8e158237c355377c089fcccba2d5ae086cd06a126794b7.
- На Windows тестовая сборка с версией установщика 1.1.9 получила пакет из публичного GitHub Releases, показала прогресс 100% после проверки подписи, тихо установила 1.1.12 и перезапустилась. Тестовая установка удалена.

## Frost 1.1.5 (7 декабря 2026 г.)

- Патч-релиз `v1.1.5`: в собранном клиенте и локализации закреплено переименование переключателя в «Frosted Glass» ([QueueSettingsDialog.tsx](../src/QueueSettingsDialog.tsx), [locale.ts](../src/locale.ts)), а также обновлён [README.md](../README.md) со скриншотами тёмной, светлой и Frosted Glass тем.
- Локальная релизная сборка NSIS (`npm.cmd exec tauri -- build -- --locked --offline`):
  - `Frost_1.1.5_x64-setup.exe`: 6 576 019 байт (6,27 MiB ≤ 30 МБ, Q04), SHA-256 `7FE7ABFB5E638F505D14A84EF50B466506EB969346C83434AEA096B721B73858`.
  - Release `frost.exe`: 23 821 824 байта, SHA-256 `33BFB57F434D0DBFBCEC5BCEE398F184D5C64AF4C6A899BB57180CFF8DAD5124`.
- Проверки перед выпуском `1.1.5`: `npm.cmd test` — PASS (56/56); `node --test tests/integration/swarm.test.mjs tests/integration/webdriver.test.mjs tests/harness/handoff.test.mjs` — PASS (8/8); `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --features qa-controls` — PASS (40/40).

## Frost 1.1.4 (7 декабря 2026 г.)

- Патч-релиз `v1.1.4`:
  - Режим «Frosted Glass» (`#glassOnlySw`, `body.glass-only`): нативный `window_vibrancy::apply_acrylic(window, None)` + `DWMWA_WINDOW_CORNER_PREFERENCE = DWMWCP_ROUND` (`8 px`), микрозернистость `2.8%`, зафиксированные пресеты для тёмной (`#0a0d16` 70%, `#dbfff4` 11%, `rimOpacity` 10%, без курсорных бликов) и светлой (`#ffffff` 32% / 44%) тем.
  - Встроенный редактор `.glass-customizer` в настройках (непрозрачность окна, зернистость, цвета окна/панелей/акцентов 1 и 2, кнопка «Сбросить»); удалён старый слайдер непрозрачности из UI настроек.
  - Исправлено позиционирование `.snowc`/`.snowcap` при `glass-only`; добавлен dev-стенд предпросмотра (`src/previewMock.ts`) и `optimizeDeps.entries` в `vite.config.ts`.
- Локальная релизная сборка NSIS (`npm.cmd exec tauri -- build -- --locked --offline`):
  - `Frost_1.1.4_x64-setup.exe`: 6 576 490 байт (6,27 MiB ≤ 30 МБ, Q04), SHA-256 `667B51295A92DB21E50FDDEDD3FDAE1AD2D034F4ED5880052604D77D689C1398`.
  - Release `frost.exe`: 23 821 824 байта, SHA-256 `4CB8EF875DA2FB6E8D7FF608BF3D11C14C2355D74EA20A77AEDC40219D2051EA`.
- Проверки перед выпуском `1.1.4`: `npm.cmd test` — PASS (56/56); `node --test tests/integration/swarm.test.mjs tests/integration/webdriver.test.mjs tests/harness/handoff.test.mjs` — PASS (8/8); `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --features qa-controls` — PASS (40/40); нативные WebView2 E2E-сценарии на диагностическом `frost.exe` (`native-smoke.ps1 -UseEdgeDirect`): `appearance` и `torrent actions` — PASS (2/2; остальные 9 сценариев не затрагивались после полного прогона `1.1.3` 11/11).

## Frost 1.1.3 (7 декабря 2026 г.)

- Патч-релиз `v1.1.3`: в раздел «Файлы» (`#ifiles`) правого инспектора добавлены пофайловые прогресс-бары `.fl .trk` (из `handle.stats().file_progress` в `librqbit` через `TorrentFile.downloadedBytes`, с живым обновлением во время загрузки) и кнопка паузы/возобновления `.fl-act` (`24×24 px`) на каждом файле, а в раздел «Оформление» настроек добавлен переключатель «Frosted Glass» (`#glassOnlySw`, `body.glass-only`).
- Локальная релизная сборка NSIS (`npm.cmd exec tauri -- build -- --locked --offline`):
  - `Frost_1.1.3_x64-setup.exe`: 6 567 547 байт (6,26 MiB ≤ 30 МБ, Q04), SHA-256 `45EDFA486A227FE9614EBEB5ECAE175A1BC966F6B30023AB77B701FC59AF1371`.
  - Release `frost.exe`: 23 816 192 байта, SHA-256 `BFEADFD74758063BEC614B9492C93015FB25E4746CC3CED406A495000482266C`.
- Проверки перед выпуском `1.1.3`: `npm.cmd test` — PASS (56/56); `node --test tests/integration/swarm.test.mjs tests/integration/webdriver.test.mjs tests/harness/handoff.test.mjs` — PASS (8/8); `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --features qa-controls` — PASS (40/40); нативные WebView2 E2E-сценарии на диагностическом `frost.exe` (`native-smoke.ps1 -UseEdgeDirect`): `appearance`, `torrent actions` (включая проверку `#ifiles .fl .trk .bar` и `#ifiles .fl .fl-act`), `queue and statistics`, `capacity`, `recovery`, `tray`, `outage`, `UDP`, `DHT`, `PEX`, `IPC selection dialog` — PASS (11/11).

## Frost 1.1.2 (6 декабря 2026 г.)

- Патч-релиз `v1.1.2`: гладкие углы окна `16 px` (DirectComposition WebView2, `DWMWA_BORDER_COLOR = DWMWA_COLOR_NONE`, `"shadow": false`, `clip-path: inset(0 round 16px)`), уменьшенное фоновое свечение `.blob`, иконка `logo_03` (`#32512`) + светлая/тёмная иконки (`#32513`, `#32514`) в ресурсах `.exe`, `minWidth: 1020`, фиксированная ширина левого бокового меню `196 px`, строго однорядный тулбар с плавным ростом поиска и кнопки `#all`, компактный режим боковой панели при высоте `<= 580 px` и новое окно меню трея `"tray"` (`228×240 px`) в стиле Liquid Glass.
- Локальная релизная сборка NSIS (`npm.cmd run tauri -- build --bundles nsis -- --locked --offline`):
  - `Frost_1.1.2_x64-setup.exe`: 6 565 729 байт (6,26 MiB ≤ 30 МБ, Q04), SHA-256 `8494A03A3AF0E34FBC8D4217CEC7DEB08DBCDC9431BA195EA7FAC6705749BF4F`.
  - Release `frost.exe`: 23 815 168 байт, SHA-256 `6AE61BA495762961E5E3CFA966F6EB38178327332AEF549FED75C34D34B6E81F`.
- Проверки перед выпуском `1.1.2`: `npm.cmd test` — PASS (55/55); `node --test tests/integration/swarm.test.mjs tests/integration/webdriver.test.mjs tests/harness/handoff.test.mjs` — PASS (8/8); `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --features qa-controls` — PASS (39/39); нативные WebView2 E2E-сценарии на диагностическом `frost.exe` `1.1.2` (`native-smoke.ps1 -UseEdgeDirect`): `appearance`, `torrent actions`, `queue and statistics`, `capacity`, `recovery`, `tray`, `outage`, `UDP`, `DHT`, `PEX`, `IPC selection dialog` — PASS (11/11).

## Frost 1.1.1 (6 декабря 2026 г.)

- Патч-релиз `v1.1.1`: исправлены замечания по макету Liquid Glass и геометрии окна десктопной сборки (убран внешний отступ/рамка вокруг `.shell.win`, удалены лишние кнопки панели инструментов и инспектора, возвращена оригинальная иконка копирования magnet-ссылки, приведены к макету диалог настроек и строка поиска, обновлены E2E-селекторы в `tests/integration/window.smoke.mjs`).
- Локальная релизная сборка NSIS (`npm.cmd run tauri -- build --bundles nsis -- --locked --offline`):
  - `Frost_1.1.1_x64-setup.exe`: 6 122 257 байт (5,84 MiB ≤ 30 МБ, Q04), SHA-256 `892349EC47E1DBDB6B8EE40FF482F237F1654275A8FE2CEC2F6EEAFED558D319`.
  - Release `frost.exe`: 23 128 064 байта, SHA-256 `76A7F7B8F04575016A4139CF4D16FFD6B6F177B22FF0949B8CF8CD8D339FE7E6`.
- Нативные WebView2 E2E-сценарии на диагностическом `frost.exe` `1.1.1` (`native-smoke.ps1 -UseEdgeDirect`): `appearance`, `torrent actions`, `queue and statistics`, `capacity`, `tray`, `outage`, `UDP`, `DHT`, `PEX`, `IPC selection dialog`, `recovery` (перепрогнан после правки селектора удаления в `window.smoke.mjs`) — PASS (11/11). Локальные кейсы `full disk` (требует прав администратора) и `HTTPS` (интерактивное подтверждение сертификата) проверяются в GitHub Actions `Windows verification`.

## Frost 1.1.0 (6 декабря 2026 г.)

- Релиз `v1.1.0`: обновление интерфейса Liquid Glass (`frost-design-review.html`) объединено с `main` через [PR #11](https://github.com/evgen8246/Frost/pull/11) (`f689d74`), версия в манифестах и установщике поднята до `1.1.0`.
- Локальная релизная сборка NSIS (`npm.cmd run tauri -- build --bundles nsis -- --locked --offline`):
  - `Frost_1.1.0_x64-setup.exe`: 6 120 835 байт (5,84 MiB ≤ 30 МБ, Q04), SHA-256 `7B06B630378B3CE6BB03BFF8145E139AE2A243AF3C34D3C5F9D320E705236BF7`.
  - Release `frost.exe`: 23 128 064 байта, SHA-256 `8979FA4DE0200F4E99D43B956D5F7D26B61E62AFF6900671CA71F07F82C814D3`.
- Проверки перед выпуском `1.1.0`: `npm.cmd test` — PASS (55/55); `node --test tests/integration/swarm.test.mjs tests/integration/webdriver.test.mjs` — PASS (7/7); `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml` — PASS (38/38); `Windows verification #88` на `f689d74` ([лог #88](https://github.com/evgen8246/Frost/actions/runs/47646940899)) — `success`.

## Обновление интерфейса Liquid Glass (ветка `antigravity/frost-design-review`), 6 декабря 2026 г.

- Внедрён новый дизайн из `frost-design-review.html` в React/TypeScript без макетных заглушек, симуляции трафика и редактора разметки (`#revRoot`): ambient-градиенты, «снежная шапка» заголовка с настраиваемым канвасом снегопада (`SnowCanvas.tsx`) и накоплением снега, сворачиваемая боковая панель (`.rail` / `[`), кастомные теги с переименованием/удалением и Undo-уведомлением (`uiPrefs.ts`), живые SVG-спарклайны приёма/отдачи за 60 с и 40 с (`Sparkline.tsx`), переключатель лимита скорости, «Пауза всё / Продолжить всё», сортировка кликом по заголовкам колонок, интерактивное переключение файлов и копирование magnet-ссылки в инспекторе, выбор акцентного цвета, компактный режим и pointer-tracking Liquid Glass hover-эффекты (`liquidGlass.ts`).
- Обратная совместимость IPC v1 (`docs/API_CONTRACT.md`) и SQLite (`frost.sqlite3`) сохранена полностью.
- Среда — Windows 11 Pro x64 26H2 (26300), Node 24.22.0, Rust с MSVC, WebView2 / Edge WebDriver.
- Локальная релизная сборка NSIS (`npm.cmd run tauri -- build --bundles nsis -- --locked --offline`):
  - `Frost_1.0.1_x64-setup.exe`: 6 117 888 байт (5,83 MiB ≤ 30 МБ, Q04), SHA-256 `919401C717E6ED5AECADF9AFA5D97857BDCBEE8B5811B9FC430619311099E737`.
  - Release `frost.exe`: 23 128 064 байта, SHA-256 `2BED323368C1C40D27C3CAB805D7B5C39B2ECA86D06CBAA2AA181E41D2154297`.

| Команда | Результат |
| --- | --- |
| `npm.cmd test` | PASS, Vitest 55/55 (10 файлов, включая новые тесты `tests/unit/uiPrefs.test.ts` и `tests/unit/library.test.ts`). |
| `node --test tests/integration/swarm.test.mjs tests/integration/webdriver.test.mjs tests/harness/handoff.test.mjs` | PASS, 8/8. |
| `npm.cmd run build` | PASS, `tsc --noEmit && vite build`. |
| `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --features qa-controls` | PASS, 38/38. |
| `cargo build --locked --offline --manifest-path src-tauri/Cargo.toml --features custom-protocol` | PASS. |
| `cargo build --locked --offline --manifest-path src-tauri/Cargo.toml --features custom-protocol,qa-controls` | PASS. |

- Нативные E2E-сценарии в WebView2 (`native-smoke.ps1 -UseEdgeDirect`):
  - `appearance`, `torrent actions`, `queue and statistics`, `recovery`, `tray` — PASS после финальных правок CSS/TSX.
  - `outage`, `capacity` (включая 500 записей и 20 параллельных загрузок), `UDP`, `DHT`, `PEX`, `IPC selection dialog` — PASS на диагностическом EXE новой UI-ветки.
  - Визуальный и интерактивный аудит через Edge WebDriver на `1100×720` (тёмная и светлая темы, диалог настроек) и `800×500` (светлая тема): `overflowX = 0`, все 3 панели и 8 кнопок действий инспектора видимы, теги/Undo/коллапс/снег/спарклайны/сортировка работают без наложений.
  - Полный прогон в облачном CI [Windows verification #85](https://github.com/evgen8246/Frost/actions/runs/47645377034) на `50f1c69` прошёл со статусом `success` (`full disk`, `HTTPS`, `tauri-driver`, прямой Edge `DHT` и все шаги сборки/тестов).

## Frost 1.0.1

- Релиз `v1.0.1` указывает на `5da32e68fd403738d1b338c6eead36ca5fe9717f`. NSIS собран из эквивалентного дерева `1271516` с `npm run tauri -- build --bundles nsis -- --locked`. SHA-256 NSIS `26EB72F550F6AA19FF82C150B356DDE5E563FB5EDA9FFA05B3A0B1BD5802E033`, размер 6 107 632 байта. [Релиз](https://github.com/evgen8246/Frost/releases/tag/v1.0.1)
- Windows Server 2022 x64, одноразовый runner. `Frost_1.0.1_x64-setup.exe /S`, `associations.smoke.ps1` и `uninstall.exe /S` прошли. Затем стенд не смог вызвать меню трея при проверке обновления. [Журнал чистой установки](https://github.com/evgen8246/Frost/actions/runs/47365765934)
- Отдельный повтор `native-smoke.ps1 -UseNativeTray -UseEdgeDirect -Cases recovery` прошёл после замены вызова меню на штатный IPC `shutdown` в тестовой ветке. NSIS установил 1.0.1 поверх опубликованного 1.0.0 в тот же каталог. На прежнем тестовом профиле восстановились загрузки, пауза, выбор файлов и прогресс. Файлы совпали побайтно. [Журнал обновления](https://github.com/evgen8246/Frost/actions/runs/47366365018)
- Обычный Windows CI прошёл со второй попытки после ошибки занятого порта WebDriver. Гостевая Windows 11 отменена по указанию владельца. [Windows CI](https://github.com/evgen8246/Frost/actions/runs/47362006332)

## После выпуска — удаление и порядок очереди, 4 декабря 2026 г.

Проверенный код — `ce3842e5f6f70fd76e4d9f948793644df6d60af9` на основе `ac47d79`. Среда — Windows 11 x64 26H2 (26300.9974), Node 24.22.0, Rust с MSVC. Повторное независимое ревью прошло без блокирующих замечаний.

| Команда | Результат |
| --- | --- |
| `npm.cmd test` | PASS, Vitest 50/50. |
| `npm.cmd run build` | PASS, TypeScript и Vite. |
| `node --test tests/integration/swarm.test.mjs tests/integration/webdriver.test.mjs` | PASS, локальные фикстуры 7/7. |
| `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --features qa-controls` | PASS, 37/37, включая сбой сохранения сессии, повтор удаления, перезапуск и сдвиг по актуальной очереди. Журнал `.qa-tmp/review-fixes-rust.log`. |
| `cargo build --locked --offline --manifest-path src-tauri/Cargo.toml --features custom-protocol,qa-controls` | PASS, диагностический EXE SHA-256 `BC3BE779FE7C3F69CB20349F783CDDDFFC1ADE3E21B27868096EBAE4E4E00136`. |

Независимая проверка диагностического EXE через Edge WebDriver и WebView2 158.0.4370.45. Команда — `tests/integration/native-smoke.ps1 -Binary $binary -Edge 'E:/Frost-Build/edgedriver/msedgedriver.exe' -Directory $directory -UseEdgeDirect -Cases @('torrent actions','queue and statistics')`. Профили изолированы, установленный Frost не использовался.

- `torrent actions` — PASS. Перепроверка восстановила повреждённую часть файла. Отмена сохранила оба файла, подтверждение удалило их и сохранило посторонний файл. Журнал — `.qa-tmp/review-fixes-native/independent-qa-loopback/frost-14d355f3-0852-4d22-b8e7-d37fb50498dc`.
- `queue and statistics` — PASS при отдельном повторе с новым профилем и `-Cases 'queue and statistics'`. Проверены перемещение стрелкой через IPC, числовой `position`, поиск, сортировка, очередь, параллелизм и статистика. В первом прогоне проверки продукта прошли, но WebDriver не завершил `DELETE /session` в срок. При повторе ошибок закрытия нет. Журнал повтора — `.qa-tmp/review-fixes-native/independent-qa-queue-retry/frost-91ae844c-6546-4150-a9cb-e38296073205`.
- Установщик с этими исправлениями не собирался и не проверялся.

## Публикация Frost 1.0.0 — 4 декабря 2026 г.

Тег `v1.0.0` указывает на `8625e31f356c49e663d1d4ebe6699d1df383d210`. Готовый NSIS собран из `4c7aa80`. Опубликованный установщик и файл контрольной суммы скачаны из GitHub Release, SHA-256 обоих файлов сверены. SHA-256 NSIS `2290E4667B66942ECAE06F2E5BC5803977FEF1F63E670C277978436AD1678F90`. [GitHub Release](https://github.com/evgen8246/Frost/releases/tag/v1.0.0)

## NSIS-кандидат с исправлением magnet/DHT — 4 декабря 2026 г.

- Исходники `4c7aa806f604924ef9a722beca7e953847984571`. [Установщик Frost 1.0.0 x64](../artifacts/frost-1.0.0-4c7aa80/Frost_1.0.0_x64-setup.exe) — 6 095 304 байта, SHA-256 `2290E4667B66942ECAE06F2E5BC5803977FEF1F63E670C277978436AD1678F90`. SHA-256 установленного EXE `6E986474FCF4DB03CA0E0DAC523895BDA2A7BB43B00FCCA335C2B5D4B639AEC2`. Архив скачан из артефакта GitHub Actions, SHA-256 архива и установщика сверены.
- Диагностика старого кандидата на Windows runner показала получение magnet-метаданных через DHT и отсутствие запросов блоков после добавления. Frost теперь передаёт адреса, найденные при предпросмотре публичного magnet, как начальные адреса пиров. Для приватных magnet сохраняется предыдущий способ поиска пиров. Независимое ревью блокирующих замечаний не выявило.
- В [GitHub Actions #61](https://github.com/evgen8246/Frost/actions/runs/47330872998) прошли `npm test` (50/50), сетевые и WebDriver-фикстуры (7/7), `cargo test --locked --manifest-path src-tauri/Cargo.toml` (35/35) и `npm run tauri -- build --bundles nsis -- --locked`.
- Установленный EXE проверен на отдельном Windows Server 2022 runner. В `DHT` magnet без трекера получил единственный ответ с адресом сида от локальной фикстуры, получил метаданные, запросил оба блока, содержимое обоих файлов совпало. Сценарии `torrent actions` (включая приватный magnet, предпросмотр и выбор файла), `UDP`, `PEX` и `HTTPS` прошли. Для `recovery` runner не предоставил значок Frost в трее, поэтому результат этого сценария не подтверждён. Общий статус #61 — failure по шагу `recovery`.
- Полный [Windows CI #62](https://github.com/evgen8246/Frost/actions/runs/47332656589) на `f992b70` прошёл. Успешны нативные сценарии WebView2, включая восстановление с диагностической сборкой, отдельный HTTPS-трекер и прямой DHT-прогон через Edge.
- Предыдущий EXE из `64af980` был установлен при первоначальной сверке Windows 11 владельца. К началу чистой установки `4c7aa80` предыдущего EXE и записи его деинсталлятора уже не было.

### Целевая приёмка установленного кандидата на Windows 11

Среда — Windows 11 Pro x64 26H2, сборка 26300.9974, обычный запуск под учётной записью владельца с токеном среднего уровня (SID `S-1-16-8192`). SHA-256 NSIS и установленного EXE совпали с указанными в разделе выше. Стенд использовал временные профили и раздачи на loopback. Журналы в `.qa-tmp/nsis-4c7aa80-win11-44ea4d6d-f384-45a4-a304-4988cd7e19fa/`.

| Критерий | Результат |
| --- | --- |
| M09, DHT | PASS. `native-smoke.ps1 -UseEdgeDirect -UseNativeTray -Cases DHT,recovery`. Magnet без трекера получил метаданные и единственный ответ DHT с адресом локального сида. Сид передал два запрошенных блока, оба файла совпали с эталоном, обращений к трекеру не было. Журнал `win11-smoke.log`. |
| M21 / Q07 | PASS. Команда выхода из штатного трея остановила процесс. После запуска того же профиля активная и приостановленная записи восстановились. Активная раздача завершилась автоматически. Приостановленная сохранила выбор, каталог и 50% прогресса. После возобновления получена только недостающая часть, оба файла совпали по SHA-256. Журнал `win11-smoke.log`. |
| Q09 | PASS. При отсутствующей установке NSIS `/S` завершился с кодом 0, установил точный EXE и зарегистрировал деинсталлятор. Установленный клиент отработал обе сквозные проверки. Штатный деинсталлятор `/S` завершился с кодом 0. EXE, деинсталлятор, запись удаления и ProgID Frost исчезли. Кандидат снова установлен тем же NSIS, SHA-256 EXE сверен. Журналы `install.log` и `uninstall.log`. |

Независимая сверка журнала и assertions стенда подтвердила результаты. DHT проверена вызовом `add_magnet` на локальной фикстуре. Свидетельство Q09 относится к неповышенному токену владельца. Матрица ниже хранит результаты предыдущего кандидата на его собственных хешах.

## Матрица приёмки предыдущего NSIS из 64af980 — 4 декабря 2026 г.

Кандидат NSIS из `84cd382`, исходники `64af980`. SHA-256 NSIS `B13F07DDE0F7A8784C1865CEA555728B0C8F5A6EBD2C83EFE5E9276639A95CAB`. SHA-256 установленного EXE `5D6081F748B239C011B8450A9943B452BAC77210F5AA0074DBFD5765D4941A3A`. Среда установочных прогонов — Windows 11 Pro x64 26H2, сборка 26300.9974. Стенды использовали временные профили и локальные тестовые раздачи.

- R — `native-smoke.ps1 -UseEdgeDirect -UseNativeTray -Cases recovery,'torrent actions'`, журнал `.qa-tmp/q08-installed-a594056e-ea35-4cc2-aefc-7b96dfb48ebe/run.log`.
- S — `queue and statistics` с локальным TCP-портом 49160, журнал `.qa-tmp/installed-speed-db8ac2fe-0238-4698-975c-1d8bc99acd45/run.log`.
- H — `HTTPS` с временным сертификатом, журнал `.qa-tmp/https-certutil-67756075-3cf5-435e-9c4c-c523d442ad74/run.log`.
- N — `native-smoke.ps1 -UseEdgeDirect -UseNativeTray -Cases outage,tray,capacity,UDP,PEX`, журнал `.qa-tmp/acceptance-matrix-e38ddecf-8cf0-462c-af38-3e39bb47580d/run.log`. В этом журнале также сохранена первоначальная ошибка временной копии сценария границы каталога. Исправленный повтор записан в `boundary.log` в том же каталоге.

| Критерий | Статус | Свидетельство |
| --- | --- | --- |
| M01 | PASS | R — одна запись, выбранные файлы совпали по SHA-256. |
| M02 | PASS | R — получены magnet-метаданные и совпало содержимое выбранного файла. |
| M03 | PASS | R — перетаскивание открыло штатный диалог выбора. |
| M04 | PASS | R — файлы найдены в выбранном каталоге. |
| M05 | PASS | R — выбранный файл совпал, объём и запросы частей соответствовали выбору. |
| M06 | PASS | R — прогресс остановился на паузе и достиг 100% после возобновления. |
| M07 | PASS | R — сохранение файлов при удалении записи и отмене, удаление только файлов раздачи при подтверждении. |
| M08 | PASS | R — перепроверка восстановила повреждённую часть и SHA-256. |
| M09 | Частично | HTTP в R, HTTPS в H, UDP и PEX в N. DHT прошёл в GitHub Actions #51 на диагностической сборке fda524e. Для DHT на точном EXE требуется независимая среда вне ПК владельца. |
| M10 | PASS | S и N — независимые передачи одновременно продвигались. |
| M11 | PASS | S — лимиты загрузки и отдачи измерены до и после снятия. |
| M12 | PASS | S — лимит параллелизма и FIFO. |
| M13 | PASS | S — подключённые пиры и отдельно неизвестные показатели очереди. |
| M14 | PASS | S — ETA и ratio сверены с состоянием, скоростью и счётчиками. |
| M15 | PASS | N — закрытие окна и восстановление того же окна через трей. |
| M16 | PASS | N — завершение скрытой передачи, общая пауза и возобновление из трея. |
| M17 | PASS | Отчёт M17 — запуск в фоне после входа, выключенный режим подтверждён владельцем. |
| M18 | PASS | Отчёт M18 — видимый баннер подтверждён владельцем, одна запись Windows. |
| M19 | PASS | Владелец подтвердил сценарий открытия через Проводник. |
| M20 | PASS | Отчёт установки — передача magnet через зарегистрированный ProgID при холодном запуске и открытом Frost. |
| M21 | PASS | R и обновление NSIS — выход через трей, каталог, выбор, очередь, пауза и докачка с сохранением частей. |
| M22 | PASS | S — поиск, фильтры и возврат полного списка. |
| M23 | PASS | S — числовой порядок скорости, размера и прогресса. |
| M24 | PASS | S — счётчики и скорости обеих сторон сверены с тестовым сидом и пиром. |
| M25 | PASS | Отчёт оформления и подтверждение владельца, включая системное отключение прозрачности. |
| M26 | PASS | Отчёт оформления и подтверждение владельца для RU/EN. |
| M27 | PASS | Отчёт оформления — язык и прозрачность восстановились после перезапуска. S и R подтверждают применение настроек очереди и сохранённых параметров раздачи. |
| Q01 | PASS | Установленный EXE, 5 холодных запусков 1 044–1 136 мс. |
| Q02 | PASS | Пик 93 052 928 байт после стабилизации. |
| Q03 | PASS | Средняя загрузка CPU 0,0%, 27 замеров за 30,2 с после 30 с стабилизации. |
| Q04 | PASS | NSIS 6 101 305 байт, WebView2 загружается по требованию. |
| Q05 | PASS | N — 20 активных раздач с фактическим прогрессом. |
| Q06 | PASS | N — 500 записей, поиск и удаление целевой записи. |
| Q07 | PASS | Свидетельства M21, включая выход через трей. |
| Q08 | PASS | Шесть сценариев ниже. Открытых критических дефектов по отчёту нет. |
| Q09 | PASS | Владелец подтвердил чистую установку, запуск, использование и удаление без повышения. |

Локальный офлайн-прогон M09 владельцем: RESULT=FAIL. Скрипт сверил SHA-256 установленного кандидата. Frost принял magnet, но загрузка через локальную DHT-фикстуру не достигла статуса раздачи до тайм-аута. Причина остановки передачи не установлена. Журнал: Frost-DHT-669b1f5a-167e-499c-a04a-ac30eaee2aea/dht-offline.log.

Независимый прогон DHT на установленном NSIS 84cd382: [GitHub Actions #53](https://github.com/evgen8246/Frost/actions/runs/47325323163), Windows Server 2022. SHA-256 установщика и EXE совпали с матрицей. Фикстура получила один запрос get_peers и отправила один ответ с сидом. Сид получил два TCP-подключения, завершил одно рукопожатие и выдал метаданные один раз. Запросов блоков и передач блоков было ноль. Тайм-аут произошёл после успешного получения метаданных, при ожидании завершения загрузки.

### Q08 — шесть сценариев установленного кандидата

| Сценарий | Результат |
| --- | --- |
| Потеря сети | PASS, N. После остановки и возврата локального сида Frost самостоятельно продолжил передачу. Оба файла совпали. |
| Исчерпание места | PASS, `q08-full-dd6f6040-aa6b-4109-9965-4824c2ef3b36/run.log`. Ошибка на отдельном VHD, затем докачка и сверка всех файлов после освобождения места. |
| Дубликат | PASS, R. Повторное добавление того же метаинфо отклонено с сообщением о существующей записи. |
| Повреждённый .torrent | PASS, R. Некорректное метаинфо отклонено с ошибкой чтения. |
| Выход за пределы каталога | PASS, N, `boundary.log`. Путь с компонентом родительского каталога отклонён, контрольный файл побайтно сохранён, новых файлов в проверяемом каталоге нет. |
| Удаление данных | PASS, R. Отмена сохранила данные. Подтверждение удалило только файлы раздачи. Посторонний файл сохранился. |

## Целевые проверки установленного кандидата — 4 декабря 2026 г.

Кандидат NSIS из `84cd382`, исходники `64af980`. Проверки выполнены на Windows с установленным Frost, EdgeDriver и временными профилями.

- `native-smoke.ps1 -UseEdgeDirect -UseNativeTray -Cases 'queue and statistics','full disk'`. M12 PASS: подтверждены лимит параллельных загрузок, продвижение очереди FIFO и содержимое файлов. Проверка ограничения скорости остановилась на недоступном порте QA. Полный диск не воспроизведён: создание отдельного VHD потребовало повышения прав. Журнал `.qa-tmp/installed-targeted-f21773a0-e8ca-4368-b838-973e6587d849/run.log`.
- Повтор в копии harness без вызова проверки лимитов прошёл. Подтверждены поиск, фильтры и сортировка по размеру и прогрессу. Сортировка по текущей скорости, двусторонняя статистика, показатели пиров, ETA и ratio требуют отдельных свидетельств. Журнал `.qa-tmp/installed-library-c9d27378-66f3-46fd-94aa-ffaddae7ccfc/run.log`.

### Продолжение целевых проверок

- На установленном кандидате прошли recovery и torrent actions. Проверки включали отклонение дубликата, восстановление повреждённого куска, сохранение файлов при отмене удаления, удаление выбранных данных и сохранение постороннего файла. Журнал: .qa-tmp/q08-installed-a594056e-ea35-4cc2-aefc-7b96dfb48ebe/run.log.
- Прогон queue and statistics прошёл после подстановки штатного TCP-порта 49160 в копию стенда. Перед запуском порт был свободен. M11: загрузка 261199 → 39953962 Б/с, отдача 261956 → 40325708 Б/с после снятия лимита. Также прошли проверки показателей пиров, ETA, ratio, сортировки по скорости и сопоставления счётчиков с переданными байтами. Журнал: .qa-tmp/installed-speed-db8ac2fe-0238-4698-975c-1d8bc99acd45/run.log.
- Q08, заполнение диска: PASS на установленном кандидате. Отдельный VHD на 64 МиБ создан через UAC. Frost сообщил об исчерпании места, после освобождения места докачал файлы, содержимое совпало. VHD отключён. Журнал: .qa-tmp/q08-full-dd6f6040-aa6b-4109-9965-4824c2ef3b36/run.log.
- M18: повторный прогон подтвердил ровно одну запись в журнале уведомлений Windows для тестовой раздачи. Видимый баннер не подтверждён. Журнал: .qa-tmp/m18-interactive-eecf3ff7-bbfc-4558-a5a6-96e6dd152c1a/run.log.


## M09 — HTTPS-трекер установленного кандидата, 4 декабря 2026 г.

**PASS.** Установленный Frost из NSIS 84cd382 на Windows 11 Pro x64. Копия native-smoke.ps1 с EdgeDirect и временным профилем импортировала тестовый сертификат через certutil после подтверждения владельца. HTTPS-трекер вернул пира, загрузка завершилась, содержимое файлов совпало. После прогона сертификат отсутствовал в CurrentUser\My и CurrentUser\Root. Журнал: .qa-tmp/https-certutil-67756075-3cf5-435e-9c4c-c523d442ad74/run.log.


GitHub Actions [#48](https://github.com/evgen8246/Frost/actions/runs/47308782567), коммит b466fea. HTTPS прошёл в обеих попытках после перехода на хранилище LocalMachine на runner. Итог Windows job — failure. Первая попытка остановилась по тайм-ауту WebDriver в native WebView2. Во второй native WebView2 прошёл, тайм-аут возник в DHT при прямой сессии Edge.

GitHub Actions [#51](https://github.com/evgen8246/Frost/actions/runs/47315211998), коммит fda524e. Windows job прошёл полностью, включая native WebView2, HTTPS и прямую сессию Edge с DHT. Диагностическая сборка использовала IPv4 и локальный bootstrap для DHT-фикстуры. Решение по CI основано на GitHub Actions.

## M18 — видимое уведомление, 4 декабря 2026 г.

**PASS.** На установленном кандидате из NSIS 84cd382 владелец подтвердил появление баннера Frost о завершении тестовой загрузки. Журнал Windows зафиксировал одно уведомление, без повторной записи после перезапуска и без новых записей при отключённых уведомлениях. Журнал прогона: .qa-tmp/m18-observed-b63c9afc-04a0-4e89-a725-d2cc3d695ce6/run.log.

## M19 и M25–M26 — подтверждение владельца, 3 декабря 2026 г.

**PASS по подтверждению владельца** для сохранённого NSIS-кандидата Frost 1.0.0 x64 из `84cd382`, SHA-256 `B13F07DDE0F7A8784C1865CEA555728B0C8F5A6EBD2C83EFE5E9276639A95CAB`. Владелец подтвердил полное прохождение M19 (выбор Frost обработчиком и открытие .torrent из Проводника), M25 (читаемость при выключенных системных эффектах прозрачности) и M26 (локализация RU/EN). Отдельный журнал этого прогона не предоставлен.

## Q09 — установка и удаление, 3 декабря 2026 г.

**PASS по подтверждению владельца.** Владелец подтвердил полное прохождение Q09 для согласованного NSIS-кандидата Frost 1.0.0 x64 из `84cd382`, SHA-256 `B13F07DDE0F7A8784C1865CEA555728B0C8F5A6EBD2C83EFE5E9276639A95CAB`. Подтверждение охватывает чистую установку, запуск, эксплуатацию и удаление под стандартной учётной записью без повышения прав. Отдельный журнал этого прогона не предоставлен.

## M17 — автозапуск установленного Frost, 3 декабря 2026 г.

**PASS.** Windows 11 Pro x64 26H2 (26300.9974), установленный EXE SHA-256 `5D6081F748B239C011B8450A9943B452BAC77210F5AA0074DBFD5765D4941A3A` из NSIS `84cd382`. Временная копия `native-smoke.ps1 -UseEdgeDirect -UseNativeTray -Cases 'M17 autostart'` включила автозапуск через настройки Frost. После нового входа `whoami /logonid` подтвердил смену сеанса, а `Get-CimInstance Win32_Process` показал запуск установленного EXE с `--background`. UI Automation не обнаружила главного окна Frost среди окон процесса. Frost штатно закрыт через трей, исходная выключенная настройка восстановлена, запись Run отсутствует. Владелец подтвердил, что при выключенном автозапуске Frost после входа не запускается. Вторая часть принята по свидетельству владельца.

## Дополнительные проверки установленного Frost — 3 декабря 2026 г.

Windows 11 Pro x64 26H2, сборка 26300.9974. Установленный EXE SHA-256 `5D6081F748B239C011B8450A9943B452BAC77210F5AA0074DBFD5765D4941A3A` из NSIS `B13F07DDE0F7A8784C1865CEA555728B0C8F5A6EBD2C83EFE5E9276639A95CAB`. EdgeDriver 158.0.4370.45.

- `node --no-warnings .qa-tmp/installed-84cd382-notification-harness/startup_notifications.smoke.mjs <установленный EXE> <временный профиль>`, с EdgeDirect и штатным треем. M17 частично: проверены регистрация в изолированном Run, скрытый старт с `--background`, открытие через трей и удаление тестовой записи при отключении автозапуска. Фактический повторный вход в Windows не выполнялся.
- Тот же прогон, M18 частично: запрос к журналу уведомлений Windows только по уникальному имени тестовой раздачи вернул одну запись после завершения, одну после перезапуска и ноль для другой раздачи с отключёнными уведомлениями. Два прогона UI Automation не подтвердили видимость тестового уведомления. Полная приёмка M18 остаётся открытой.
- `native-smoke.ps1 -UseEdgeDirect -UseNativeTray -Cases appearance` на установленном EXE и временном профиле прошёл. Смена языка и прозрачности отразилась в интерфейсе, настройки восстановились после перезапуска. В штатном трее найдены команды выхода на русском и английском. Полный охват диалогов и подсказки трея не проверялись. Системный переключатель прозрачности Windows не меняли, эта часть M25 открыта.

## Установка и обновление NSIS на учётной записи владельца — 3 декабря 2026 г.

Испытан установщик из `84cd3829b9f17c862ba9304f6451bde2c97569f3`, исходники `64af98029da91531aabf8dff7388daa1a41dfcc6`, SHA-256 NSIS `B13F07DDE0F7A8784C1865CEA555728B0C8F5A6EBD2C83EFE5E9276639A95CAB`. Windows 11 Pro x64 26H2, 26300.9974, учётная запись владельца, токен среднего уровня без повышения. Группа администраторов в токене используется только для отказа в доступе. Установленного Frost и существующей очереди по штатным путям перед проверкой не было. С согласия владельца для сценария обновления сначала установлена сохранённая предыдущая версия из `b3a8e55`.

| Проверка | Результат |
| --- | --- |
| `Start-Process <NSIS> -ArgumentList '/S' -Wait -PassThru` для предыдущего и нового установщика | Оба установщика завершились с кодом 0. Предыдущий EXE SHA-256 `04B2A1EAE195ACD05BE5A6F0A66BC035CA37C5A08D7D18816255C71D2D6512AF`. Новый установленный EXE SHA-256 `5D6081F748B239C011B8450A9943B452BAC77210F5AA0074DBFD5765D4941A3A`. Побайтовое сравнение с release EXE выявило только маркер сборки `UNK` → `NSS` по смещениям 17 947 432–17 947 434 при одинаковом размере 23 075 840 байт. Подпись отсутствует. |
| Временная копия `native-smoke.ps1 -UseEdgeDirect -UseNativeTray -Cases recovery` с запуском NSIS между остановкой и перезапуском | PASS. Тестовые активная и приостановленная раздачи созданы в штатном профиле, с загрузками в отдельных временных каталогах. После штатного выхода очередь скопирована, хеш каждого файла копии сверён. После установки новой версии сохранились очередь, выбор файлов, пауза и проверенные блоки. Докачаны только недостающие блоки, содержимое совпало. Резервная копия тестового профиля сохранена в `.qa-tmp/frost-30c5507d-686e-4f9e-b40c-0f6592e588eb/session-before-nsis`. |
| `associations.smoke.ps1` | Четыре запуска через зарегистрированные `Frost.Torrent` и `Frost.Magnet` прошли. Проверены холодный запуск и передача второго источника уже открытому окну через явный ProgID. Настройки приложений по умолчанию не менялись. M20 подтверждён, для M19 остаётся проверка выбора обработчика и открытия через Проводник. |
| `installed-resources.ps1 -Binary <установленный Frost.exe>` | Q01–Q03 PASS. Пять запусков: 1 136, 1 071, 1 074, 1 046 и 1 044 мс. После 30 с стабилизации за 30,2 с (27 замеров) пик частной рабочей памяти 93 052 928 байт, средний CPU 0,0%. |

После проверки очередь очищена от тестовых записей через приложение, штатная папка загрузок восстановлена и сверена через IPC. Новый кандидат оставлен установленным. Подтверждены обновление и запуск кандидата без повышения на учётной записи владельца. Для полного Q09 остаются чистая установка и удаление точного кандидата в стандартной учётной записи. Удаление на учётной записи владельца требует отдельного согласия. Остаются фактический повторный вход M17, видимое уведомление M18, полный диск для Q08, HTTPS в изолированной среде и прочие непокрытые сценарии установленного кандидата. Выпуск остаётся открытым.

## Релизная приёмка NSIS-кандидата с IPC v1 — 3 декабря 2026 г.

Исходники `64af98029da91531aabf8dff7388daa1a41dfcc6`, артефакт `84cd3829b9f17c862ba9304f6451bde2c97569f3`. Windows 11 Pro x64 26H2, сборка 26300.9974, 16 логических процессоров. Node 24.22.0, EdgeDriver 158.0.4370.45. Функциональные прогоны выполнены на release EXE из каталога сборки, SHA-256 `77D83C74F7D80E19DEFA8256C52A94BB5C08F2CE5EDBBCEB6CF64DFD6089D102`, с отдельными временными профилями. Установщик в этих прогонах не запускался.

| Проверка | Результат |
| --- | --- |
| Независимый QA, Q04, `Get-FileHash`, `Get-AuthenticodeSignature`, сверка сценария NSIS | PASS. Установщик 6 101 305 байт, SHA-256 `B13F07DDE0F7A8784C1865CEA555728B0C8F5A6EBD2C83EFE5E9276639A95CAB`, без подписи. Хеш совпал с исходным артефактом сборки. NSIS использует загрузку WebView2 по требованию. |
| `npm test -- --no-cache` | 50/50. |
| `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --features qa-controls` | 35/35, включая удаление с жёсткой ссылкой. |
| `node --test tests/integration/webdriver.test.mjs tests/integration/swarm.test.mjs` | 7/7. В песочнице loopback был недоступен, повтор вне этого ограничения прошёл. |
| `native-smoke.ps1 -UseEdgeDirect -UseNativeTray -Cases 'torrent actions','IPC selection dialog',recovery,outage,capacity,UDP,DHT,PEX` | 8/8. Полезные данные сверены, проверены изменение выбора, выход через трей и восстановление, потеря сида и возобновление, 20 одновременных передач, 500 записей, UDP, DHT и PEX. |
| `native-smoke.ps1 -UseEdgeDirect -UseNativeTray -Cases MSE,tray,appearance -Aria2 <aria2c.exe>` | 3/3. aria2 1.37.0 требовал MSE, полезные данные совпали. Проверены трей, сохранение языка, прозрачности и настроек. Проверка с системной прозрачностью Windows отдельно остаётся открытой. |
| Временная копия `native-smoke.ps1 -UseEdgeDirect -UseNativeTray -Cases recovery` в `.qa-tmp/release-64af980-upgrade-harness` | Предыдущий release EXE `C7B3B318317A6F641E8BFED657E515396FBFD94AA6EFFA4F41F9F1F13720B2C2` создал временную очередь; её открыл новый EXE. Сохранились пауза и проверенные блоки, затем файлы совпали с исходными. Новый EXE отклонил компонент родительского каталога, контрольный файл вне подкаталога раздачи остался побайтно прежним. В первых двух повторах исправлены ожидание текста ошибки и определение PID в тестовой копии. |
| `installed-resources.ps1 -Binary <release/frost.exe>` | Предварительные Q01–Q03 на release EXE. Пять запусков: 1 082, 1 068, 1 077, 1 031 и 1 028 мс. После 30 с стабилизации за 30,17 с (27 замеров) пик частной рабочей памяти 89 309 184 байта, средний CPU 0,0%. Пороги соблюдены. Прогон установленного EXE остаётся открытым. |

**Решение о выпуске открыто.** Независимый QA не обнаружил доступной гостевой Windows или отдельной стандартной учётной записи. Доступный токен хоста не позволяет подготовить такую запись. Остаются установка и удаление под обычным пользователем (Q09), ассоциации (M19–M20), обновление через NSIS с сохранением очереди, повторный вход для M17, видимое системное уведомление для M18, полный диск для Q08, HTTPS на изолированной среде и оставшиеся обязательные проверки на установленном кандидате. Исторические результаты на других SHA не закрывают эти пункты. CI текущего кандидата отдельно не подтверждён.

## NSIS-кандидат Frost 1.0.0 x64 с IPC v1 — 3 декабря 2026 г.

Сборка из чистого `64af98029da91531aabf8dff7388daa1a41dfcc6` с реализацией IPC v1 из `9cd5c74942034bc17e28807f17ad4ba1ed4cb4e3`. Среда: Windows 11 x64 26H2 26300.9974. Команда `npm run tauri -- build --bundles nsis -- --locked --offline` успешно собрала оптимизированный EXE и установщик.

- [Frost_1.0.0_x64-setup.exe](../artifacts/frost-1.0.0-64af980/Frost_1.0.0_x64-setup.exe), 6 101 305 байт, SHA-256 `B13F07DDE0F7A8784C1865CEA555728B0C8F5A6EBD2C83EFE5E9276639A95CAB`. Контрольная сумма совпала после копирования в каталог артефактов.
- SHA-256 файла `release/frost.exe` после упаковки: `77D83C74F7D80E19DEFA8256C52A94BB5C08F2CE5EDBBCEB6CF64DFD6089D102`.
- Authenticode установщика и EXE: `NotSigned`. Установка, запуск установленного EXE и релизная приёмка этого артефакта остаются открытыми.

## IPC v1 — целевые проверки, 3 декабря 2026 г.

Проверенная реализация: `9cd5c74942034bc17e28807f17ad4ba1ed4cb4e3`. Среда: Windows 11 x64 26H2, сборка 26300.9974, Node 24.22.0, EdgeDriver 158.0.4370.45. Прогоны проводились на диагностической сборке с `qa-controls` в отдельных временных профилях.

| Команда | Результат |
| --- | --- |
| `npm run build` | TypeScript и Vite прошли после последней правки интерфейса. |
| `npm test -- --no-cache tests/unit/torrentPreview.test.ts tests/unit/transfers.test.ts tests/unit/locale.test.ts tests/unit/library.test.ts` | 20/20. После изменения локализации повторён только `locale.test.ts` (3/3). |
| `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --features qa-controls -- file_selection_is_reported_persisted_and_restored_after_a_save_error` | 1/1 после исправления гонок. Проверены валидация, откат при ошибке записи, сохранение паузы, сериализация снимка и восстановление выбора при перезапуске. |
| `cargo build --locked --offline --manifest-path src-tauri/Cargo.toml --features custom-protocol,qa-controls` | Диагностические сборки Windows прошли. |
| `native-smoke.ps1 -UseEdgeDirect -Cases 'torrent actions','queue and statistics'` | 2/2 на EXE SHA-256 `EDB0937D85FCB9425C5A091D8804B2FF241C259E4F2E8267744E4E3CB6966D50`, до последнего уточнения защиты диалогов. Проверены выбор файлов на паузе и у раздающего торрента при занятом слоте, очередь, фильтры и статистика. С `FROST_QA_OPEN_FOLDER=1` Windows приняла открытие тестовой папки, неверный ID отклонён. Содержимое окна Проводника отдельно не сверялось. |
| `native-smoke.ps1 -UseEdgeDirect -Cases 'IPC selection dialog'` | 1/1 после последней правки диалогов, EXE SHA-256 `46CA19E4CAD1FBBC80E84642F313C5A3E8F181CF29C410BDD0E16A569B29499B`. Проверены детали торрента, смена выбора через интерфейс и передача только вновь выбранной части. |

Независимое ревью выявило гонки при пересчёте очереди, формировании снимка и открытии диалогов. Исправления перепроверены Reviewer. Полный регрессионный прогон, сборка NSIS и релизная приёмка этим этапом не выполнялись.

## Локальная сборка и установка MSE-исправления — 3 декабря 2026 г.

Исходный commit `b3a8e5500380d80311fdec18e8714dc3449232f5` ветки `codex/frost-mse`; исправление MSE из `d4736af7b2aa4f30bb019733a615c36042b77655` является его предком. После исправления продуктовые исходники не менялись. Среда: Windows 11 x64, build `10.0.26300`, Cargo/Rust `1.100.1`.

| Проверка | Результат |
| --- | --- |
| `npm run tauri -- build --bundles nsis -- --locked --offline` | TypeScript/Vite и release-компиляция прошли; собран NSIS x64, 6 073 995 байт, SHA-256 `25DD2EB3A16250C19F0CCC94D53931D5D249DC6D03228D3494594A2A3D10F79A`. |
| Authenticode | Установщик и EXE не подписаны. |
| Установка через NSIS в режиме current-user и запуск приложения | Установка завершилась штатно. Установленный `%LOCALAPPDATA%\Frost\frost.exe`: 22 806 016 байт, SHA-256 `04B2A1EAE195ACD05BE5A6F0A66BC035CA37C5A08D7D18816255C71D2D6512AF`. EXE из сборки имел SHA-256 `6F07082183CB863AABCE3AB3DB100206C2BC41C16FC6DB4765DF47CC26AFA44A`; двоичное сравнение показывает только замену маркера NSIS `UNK` → `NSS` в трёх байтах. |
| Проверка очереди после запуска | Окно Frost открылось, но библиотека пуста. Созданная при запуске база `app.frost.torrent/session/frost.sqlite3` содержит 0 строк очереди. Исходная раздача пользователя после установки не возобновилась. Каталог `Downloads/Frost` и его три подпапки остались на месте; файлы загрузок не перемещались и не удалялись. |

После первоначальной диагностики владелец подтвердил, что причина была на его стороне и файлы скачиваются без проблем на установленной сборке. Это наблюдение владельца. Полная передача по исходной раздаче отдельно не записывалась. Автоматические проверки Windows [№40](https://github.com/evgen8246/Frost/actions/runs/47137251649) и [№41](https://github.com/evgen8246/Frost/actions/runs/47137272308) завершились с ошибками WebView2 и HTTPS tracker. Независимая релизная приёмка точного установщика остаётся открытой.

Проверенный установщик сохранён в репозитории: [Frost_1.0.0_x64-setup.exe](../artifacts/frost-1.0.0-b3a8e55/Frost_1.0.0_x64-setup.exe).

## Исходная диагностика загрузки публичных торрентов — 3 декабря 2026 г.

Среда: Windows 11 x64 26H2 build 26300.9974. Локальный рабочий SHA `2610aa1ec2f78b9f327b2a4d83a2148d37d45c08`. `git ls-remote origin refs/heads/main` вернул `67c0baff5d92e01125127590931a4f5cfde04673`. Установленный Frost.exe проверен в отдельных профилях через Edge WebDriver. SHA-256 EXE: `8525A56AF2ADB64E7602D8C83AF3EE6FFEFCAAA6F981E9FDC0B706F32EBB0215`.

- `node --test tests/integration/swarm.test.mjs` с доступом к сети: 5/5. В установленном Frost контрольная раздача с локальным HTTP-трекером дала один анонс, одного подключённого пира и 16 384 байта полезных данных.
- Через штатные команды установленного приложения добавлены официальные файлы .torrent Ubuntu Server 24.04.5, Fedora Workstation 45 и Arch Linux 2026.12.01. Во всех трёх случаях после проверки файлов около минуты наблюдались 0 активных пиров и отсутствие прироста счётчика. Прогон проверял начало передачи, полная загрузка не выполнялась.
- Независимые сетевые пробы: HTTPS-трекеры Ubuntu вернули по одному IPv4-адресу, TCP устанавливался, ответа на рукопожатие BitTorrent за 6 секунд не было. HTTP-трекер Fedora на порту 6969 не ответил за 8 секунд. У файла Arch нет трекеров. Оба штатных начальных узла DHT не ответили на UDP ping за 5 секунд каждый. После прогона в сохранённых таблицах DHT тестовых профилей было 0 узлов.
- `tests/integration/native-smoke.ps1 -UseEdgeDirect -Cases DHT,UDP` на диагностическом `E:/Frost-Build/main-target/debug/frost.exe`: обе локальные проверки M09 прошли. DHT нашла пира для magnet без трекера, UDP-трекер вернул пира, скачанные данные в обоих сценариях совпали.

### Сравнительный прогон и причина сбоя

- Установленный Frost повторно проверен с официальным Ubuntu Server 24.04.5. После проверки файлов около минуты держались 0 пиров и неизменный счётчик.
- На той же машине aria2 1.37.0 с `--async-dns=false --stop=55 --file-allocation=none --seed-time=0` получил около 2,5 МиБ той же раздачи. Журнал зафиксировал ответ HTTPS-трекера, рукопожатие MSE и выбор ARC4 сидом. Первый прогон aria2 со встроенным DNS-клиентом не был пригоден для сравнения из-за ошибки разрешения имён трекеров.
- Локальный регрессионный сценарий `node .qa-tmp/mse-loopback.mjs`: HTTP-трекер многократно отдал Frost адрес единственного сида, настроенного на обязательное MSE/ARC4. Установленный Frost остался на 0 пиров и 0 байт. aria2 подключился к тому же сиду и скачал все 131 072 байта. Данные совпали побайтно.
- Frost использует librqbit 8.1.1, который отправляет обычное рукопожатие BitTorrent и не согласовывает MSE. В опубликованном librqbit 9.1.0 и в проверенном upstream main `f23bacdddcc5318caa813418b8eb1b1d7307faaa` поддержки MSE тоже нет. Реализация находится в открытом [rqbit PR #633](https://github.com/ikatson/rqbit/pull/633).

- Отдельный Windows-прототип rqbit из `9b7877cbd884f77c8923e81287b6ed4bf2b2c67f` собран с `cargo build --locked -p rqbit --no-default-features --features default-tls`. В `node .qa-tmp/mse-loopback.mjs --patched` он с `--mse-mode enabled` скачал у того же локального сида весь тестовый файл (131 072 байта, побайтное совпадение). Установленный Frost в параллельном прогоне получил адрес сида, но остался на 0 байт. Прототип не входит в установленный Frost.
- На том же прототипе скрипт `node .qa-tmp/mse-rqbit-9b7877c/ubuntu-ab.mjs` запускал два прогона одного официального Ubuntu-торрента по 55 секунд с одним и тем же сидом и без поиска через DHT, трекеры и LSD. С `--mse-mode disabled` — 0 подключённых пиров и 0 проверенных байт. С `--mse-mode enabled` — 1 пир и 786 432 проверенных байта. SHA-256 прототипа: `9E5B3D2DB587C882E2ABF259B7CCB0E781D3DF71953F3ECED0CD6E36A85DBAA4`.

### Прототип Frost с патчем на стабильной базе rqbit 9.1.0

Тестовая сборка Frost подготовлена на том же Windows 11 x64. Исходная база Frost `2610aa1ec2f78b9f327b2a4d83a2148d37d45c08`, стабильная база rqbit `4309d38769ef93f6ee4f01a1ab147009a197fa8f`, патч MSE перенесён из `9b7877cbd884f77c8923e81287b6ed4bf2b2c67f`. SHA-256 итогового тестового Frost.exe: `C60E8CCFFF932A5FA52673C4430EC4D81A6DC3252A7DAB850895DF258FDC8014`. Сборка: `cargo build --locked --offline --manifest-path .qa-tmp/frost-mse-9.1.0/src-tauri/Cargo.toml --features custom-protocol,qa-controls`. Изменения движка и приложения находятся в изолированных копиях.

- `node .qa-tmp/mse-loopback.mjs <тестовый Frost.exe>`: сид требовал MSE, Frost скачал 131 072 байта и сверил их с исходным файлом побайтно. На официальной раздаче Ubuntu тот же EXE подключился к одному пиру и получил 262 144 байта до паузы.
- `node .qa-tmp/frost-mse-migration.mjs <установленный Frost.exe> <тестовый Frost.exe> <отдельный профиль>`: сохранились выбранные файлы, состояние паузы и 16 384 скачанных байта. После возобновления Frost получил только недостающую часть. Данные совпали побайтно.
- В первом прогоне `native-smoke.ps1` сценарий восстановления повторно запрашивал полученную часть (3 блока вместо 2). rqbit 9.1.0 хранит карту частей в памяти и перед выходом не ставил изменения неполной загрузки в очередь записи. После добавления записи при паузе повторные сценарии восстановления и действий с торрентами прошли. Поведение при медленной записи и аварийном завершении этим прогоном не проверено.
- Итоговая сборка: Rust-тесты Frost 33/33. На предшествующем прототипе: 15/15 тестов MSE движка, локальные DHT, UDP, PEX, очередь и статистика, потеря сида и нагрузочный сценарий на 20 загрузок и 500 записей. После изменения записи карты частей из этого набора повторно проверены Rust-тесты Frost, публичный и локальный MSE, восстановление и действия с торрентами.

Исправление MSE интегрировано в ветку codex/frost-mse и прошло независимое ревью и проверку Windows. PR #1 слит в `main` коммитом `192b056765d8a9acdc785338f313962be3124393`. Исходная пользовательская раздача отдельно не проверялась; её точная релизная приёмка и приёмка установщика остаются открытыми. Установленная версия Frost и пользовательский профиль в экспериментах не заменялись.

### Интеграция и независимая проверка

Продуктовый commit `d4736af7b2aa4f30bb019733a615c36042b77655` на базе `67c0baff5d92e01125127590931a4f5cfde04673`. Windows 11 x64 26H2, сборка 26300.9974. SHA-256 проверенного QA EXE: `02E5E135674A3FCF0DE8BDB6D4FEF0B7CFA4A23E69BD58F5B260080A4BCFC8E8`. Независимое повторное ревью исправлений завершено без блокирующих замечаний.

| Проверка | Результат |
| --- | --- |
| `npm ci`, `npm run build`, `npm test` | Чистая сборка TypeScript и Vite, 50/50 Vitest. |
| `cargo build --locked --offline --manifest-path src-tauri/Cargo.toml --features custom-protocol,qa-controls` и `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --features qa-controls` | Сборка из файлов ветки и опубликованных пакетов crates.io. Rust 34/34. |
| `cargo test --manifest-path src-tauri/vendor/librqbit/Cargo.toml --no-default-features --features default-tls --lib` с фильтрами `mse::` и `bitv::tests` и путём к vendored core через `--config patch.crates-io.librqbit-core.path` | 15 из 15 тестов MSE и 1 из 1 тест синхронной записи. Устаревший фоновый снимок не перезаписывает свежий. |
| `native-smoke.ps1 -UseEdgeDirect -Cases MSE,recovery,DHT,UDP,PEX,'torrent actions','queue and statistics',outage,capacity -Aria2 <aria2c.exe>` | Независимый QA, 9/9. MSE-only сид передал 139 264 байта, SHA-256 исходного и скачанного файлов совпал. Восстановление с 50% сохранило проверенную часть. Также прошли DHT, UDP, PEX, действия с торрентами, очередь, лимиты, Q08 и нагрузка 20 передач / 500 записей. EdgeDriver 158.0.4370.45, aria2 1.37.0, Node 24.22.0. |
| Отрицательный контроль `-Cases MSE` на прежнем QA EXE SHA-256 `AB54A0337C10588FDDBDF9B0C0E681433CCCF88E3FD4B7D8CACC63E3BF17F6E7` | Ожидаемое завершение теста по тайм-ауту через 25 секунд. Сид дважды отклонил обычное рукопожатие. |
| Официальный торрент Ubuntu Server 24.04.5 из отдельного профиля | QA EXE получил 262 144 байта. Release EXE в своём минутном прогоне остался с 0 пиров. Независимая проба в тот же период получила пустые списки пиров от обоих HTTPS-трекеров Ubuntu. |
| `npm run tauri -- build --bundles nsis -- --locked --offline` и `native-smoke.ps1 -UseEdgeDirect -Cases MSE -Aria2 <aria2c.exe>` на release EXE | Собран NSIS x64. Release EXE SHA-256 `C7B3B318317A6F641E8BFED657E515396FBFD94AA6EFFA4F41F9F1F13720B2C2` полностью скачал файл от локального MSE-only сида с побайтным совпадением. |

Кандидат `Frost_1.0.0_x64-setup.exe`, 6 072 774 байта, SHA-256 `EDE472C2B131C88EBDC71E494813032090F5F1F5C67795B05E6EB136EBF6E953`. Подпись отсутствует. Проверки MSE выполнены на EXE в отдельных профилях. Установка этим NSIS и релизная приёмка остаются открытыми. Исходная раздача пользователя не проверялась.

### Диагностика Windows smoke-сценариев — 3 декабря 2026 г.

Проверенный кодовый commit 5f7fa16834a773890645e9dbb0f212a3726ab86e, родитель 37693ac744f7fa2cc3a1653becd3f5674edd6d48. Проверка выполнена независимо на Windows 11 x64 26H2 build 26300.9974, PowerShell 7.6.9 и Node.js 24.22.0.

| Проверка | Результат |
| --- | --- |
| node --test tests/integration/swarm.test.mjs | 6/6. Проверено закрытие принятого HTTPS tracker TCP-соединения без TLS ClientHello через swarm.close(). Отдельный запуск нового теста: 1/1, 15,31 мс. |
| node --check tests/integration/window.smoke.mjs | Прошёл. |
| Parser.ParseFile для tests/integration/native-smoke.ps1 и tests/integration/tray.ps1 | Ошибок синтаксиса нет. |
| git diff --check 5f7fa16^ 5f7fa16 | Прошёл. |

Тайм-аут дочернего smoke-процесса сокращён до 240 секунд при 300-секундном лимите шага CI; после принудительной остановки скрипт ждёт до 10 секунд и выводит последние 60 строк stdout и stderr до очистки WebDriver и сертификата. Номинальный запас — 60 секунд, до 50 секунд после максимально долгого ожидания завершения. Медленный старт WebDriver и подготовка сертификата могут уменьшить этот запас. Реальный пятиминутный тайм-аут GitHub Actions на этом commit ещё не повторён; новое выполнение CI нужно для проверки журналов и сетевого сценария на runner.

## Feature Freeze — 3 декабря 2026 г.

Базовый commit `2610aa1ec2f78b9f327b2a4d83a2148d37d45c08` совпал с GitHub `main` перед заморозкой. Новые функции отложены до окончания релизного этапа. Допустимы минимальные исправления подтверждённых блокирующих дефектов с регрессионным тестом, независимым ревью и повтором затронутых сценариев на Windows 11.

Результаты первого прохода аудита приведены ниже. Результаты I15 сохраняют исходную область проверки. Релизная приёмка проводится отдельно.

## Первый проход независимого аудита — 3 декабря 2026 г.

База аудита `2610aa1ec2f78b9f327b2a4d83a2148d37d45c08` совпала с GitHub `main` перед заморозкой (`0/0`). В исходном рабочем дереве `git status` завершился отказом в доступе. Отдельные проверки индекса, изменённых отслеживаемых и неотслеживаемых файлов завершились без записей. Тесты запускались из архива проверенного SHA с локальной копией установленных зависимостей.

### Контракт и исходники

- **Открыто до релизной приёмки.** [IPC-контракт](API_CONTRACT.md#команды) и [спецификация](SPEC.md#api-контракт) заявляют `get_torrent_details`, `set_file_priority` и `open_download_folder`. В [регистрации Rust](../src-tauri/src/main.rs#L119) и в приложении эти команды отсутствуют. Событие `frost://snapshot` также отсутствует. [Интерфейс](../src/App.tsx#L77) запрашивает `list_torrents` и `get_session_stats` повторно через 600 мс после ответа. Описание `queuePosition` в контракте перечисляет загружаемые и ожидающие записи, а [реализация](../src-tauri/src/transfer/queue.rs#L476) включает также проверяемые и незавершённые приостановленные записи. M05 проверяет выбор файлов при добавлении, M24 проверяет значения статистики. Расхождение с IPC v1 подтверждено исходниками. Требуется решение о составе контракта 1.0.
- Уточнённые запросы Graphify по `Payload`, `prepare_restore` и `take_pending_sources` сверены с исходниками. Сверены валидация путей, удаление по валидированным дескрипторам, восстановление сессии и повторной проверки, производители и потребители событий трея и запуска, настройки Tauri и установка для текущего пользователя. Функции диагностики в зарегистрированных командах включаются только в сборке с `qa-controls`. Выводы статической проверки ограничены этими путями.

### Новые свидетельства на Windows 11 x64 26H2, сборка 26300.9974

| Проверка | Результат и границы |
| --- | --- |
| `npm test -- --no-cache` | 50 из 50. |
| `npm run build` | Сборка TypeScript и Vite прошла. |
| `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml` | После переноса кэша в доступный каталог сборка и запуск прошли. 32 из 33. Один тест остановился на `fs::hard_link` в [подготовке данных](../src-tauri/src/transfer/payload.rs#L232) с Win32 5 до проверок удаления. Отдельная попытка создать жёсткую ссылку во временном каталоге получила тот же отказ. Сценарий требует повтора. |
| `node --test tests/integration/webdriver.test.mjs` | 1 из 1. Тест проверяет параметры запуска, сквозной сеанс не проверен. |
| `node --test tests/integration/swarm.test.mjs` | Проверка bencoding прошла. Сетевые сценарии не подтверждены. `connect EACCES 127.0.0.1` воспроизведён отдельной попыткой соединения с локальным тестовым сервером. |
| NSIS, независимый QA | Версия 1.0.0, 4 714 209 байт, SHA-256 `48FDDBF2A95A76CFCD81AA1FE51865BA973042DCC013A027C83382AA9C1AEFDD`, без подписи. Между SHA сборки `eaf442b` и базой аудита продуктовые файлы, зависимости и конфигурация сборки не менялись. Release EXE и установленный EXE совпали со свидетельствами I15 и различаются только маркером `UNK` → `NSS`. Установка и удаление в этой сессии не повторялись. |

### Q08 и отдельная релизная приёмка

| Сценарий Q08 | Свидетельство I15 и оставшаяся проверка |
| --- | --- |
| Потеря сети | Для остановки и возврата локального сида есть отдельный [сценарий](../tests/integration/window.smoke.mjs#L792). В актуальной записи I15 нет отдельного результата на кандидате. |
| Полный диск | Независимый QA сверил результат в журнале `frost-i15-q08-standard-mx7fqntc/standard-smoke-retry.log`, строка 39. Установленный кандидат успешно завершил повтор после освобождения места, данные совпали. |
| Дубликаты и повреждённый .torrent | Отдельные проверки входят в сценарий [recovery](../tests/integration/window.smoke.mjs#L178). I15 фиксирует общий PASS на установленном кандидате. В релизной приёмке нужны отдельные записи для обоих сценариев. |
| Пути вне каталога | В recovery проверено отклонение недопустимого имени Windows. Проверка границы каталога с подтверждением отсутствия записи за его пределами отдельно не засвидетельствована. |
| Удаление данных | I15 M07 и проверки recovery фиксируют сохранение данных при отмене и сохранение постороннего файла при подтверждении. |

На окончательном установленном кандидате QA отдельно фиксирует M11–M14, фильтры M22, M23–M24, M17 при входе в Windows с включённым и выключенным автозапуском, M18 с видимым однократным уведомлением и Q01–Q03. Для Q08 фиксируются все шесть сценариев. Исторические Q04 и Q09 привязаны к хэшу установщика I15. Релизная приёмка фиксирует их для хэша распространяемого установщика. Для установки, удаления и повторного входа используется отдельная учётная запись или гостевая Windows 11.

Независимый Reviewer подтвердил расхождение IPC и пределы свидетельств Q08. После решения по контракту требуется отдельный интеграционный прогон команд и событий по [критериям приёмки](ACCEPTANCE_CRITERIA.md#качество-сборки). Других блокирующих дефектов в проверенных путях не подтверждено. Статус I15 остаётся принятым в пределах исходных прогонов.

## I15 — приёмка на Windows 11, 3 декабря 2026 г.

Проверенный код main: commit 8504602bc868f546d001f39f26b3ee4bb79f1863. Установленный NSIS-кандидат собран из eaf442b4c5cfb0c73af92aaee39867973d592eae; между этими commit менялись только docs, QA-тесты и Graphify, product source не менялся. Windows 11 x64 26H2 build 26300.9974.

Установщик: E:\Frost-Build\main-target\release\bundle\nsis\Frost_1.0.0_x64-setup.exe, 4 714 209 байт, SHA-256 48FDDBF2A95A76CFCD81AA1FE51865BA973042DCC013A027C83382AA9C1AEFDD, Authenticode не подписан. QA независимо подтвердил размер, хэш и установку в C:\Users\evgen\AppData\Local\Frost.

Release EXE для Q01–Q03: E:\Frost-Build\main-target\release\frost.exe, 19 069 952 байта, SHA-256 009337035939742CA49C124B63ED34B1A1891459129B9F0796840E6230732440. Диагностический EXE для QA-only сценариев: E:\Frost-Build\main-target\debug\frost.exe. Edge WebDriver 158.0.4370.45 соответствует WebView2.

### Проверки сборки

Для этого commit ранее прошли cargo test --locked --offline --manifest-path src-tauri/Cargo.toml (33/33), npm test (50/50), npm run build и node --test tests/integration/swarm.test.mjs (5/5). NSIS собирался локально из main. Сквозные сценарии ниже выполнялись с отдельными временными профилями.

### Сводка обязательных критериев

| ID | Результат на Windows 11 | Свидетельство и предел |
|---|---|---|
| M01 | PASS | Установленный клиент принял корректный .torrent, загрузил выбранные данные. |
| M02 | PASS | Magnet получил метаданные и завершил загрузку. |
| M03 | PASS | Drop .torrent на окно открыл штатный выбор. |
| M04 | PASS | Выбранный каталог использовался и сохранился после перезапуска. |
| M05 | PASS | Выбор файла ограничил загрузку; содержимое и SHA-256 совпали. |
| M06 | PASS | Пауза и возобновление стабилизировали, затем продолжили передачу. |
| M07 | PASS | Отмена сохранила данные; подтверждённое удаление удалило только файлы раздачи, sentinel сохранился. |
| M08 | PASS | Перепроверка восстановила повреждённые данные; SHA-256 совпал. |
| M09 | PASS | HTTPS, UDP, DHT и PEX обнаружили пира; файлы совпали с тестовым сидом. |
| M10 | PASS | На установленном кандидате одновременно работали 20 передач. |
| M11 | PASS, diagnostic | Лимиты загрузки/отдачи и снятие лимитов изменяли наблюдаемые скорости. |
| M12 | PASS, diagnostic | Лимит активных загрузок и порядок запуска очереди соблюдались. |
| M13 | PASS, diagnostic | Показатели известных пиров и неизвестное значение отделены от измеренного нуля. |
| M14 | PASS, diagnostic | ETA и ratio сверены со скоростью и счётчиками передачи. |
| M15 | PASS | Закрытие окна скрыло его; открытие настоящим меню трея восстановило то же окно. |
| M16 | PASS | Фоновая передача продолжалась; общая пауза и возобновление из трея сработали. |
| M17 | PASS | Пользователь вручную подтвердил, что автозагрузка Frost работает. Автотесты на изолированном профиле также проверили Run-регистрацию, запуск с --background, открытие через трей и отключение автозапуска. |
| M18 | PASS | Автотесты подтвердили одно событие завершения, подавление при выключенной настройке и отсутствие повтора после рестарта. Пользовательский снимок Центра уведомлений от 03.12.2026 12:52:14 показывает четыре видимых уведомления Frost «Загрузка завершена» с разными именами Frost-QA и временем 12:10, 12:29, 12:31 и 12:32. Это подтверждает отображение Windows. Предыдущая UIA-проверка, вернувшая 0, была ложным отрицательным результатом. |
| M19 | PASS | Зарегистрированный обработчик .torrent работал при холодном и тёплом старте; выбор приложений по умолчанию сохранился. |
| M20 | PASS | Зарегистрированный обработчик magnet работал при холодном и тёплом старте. |
| M21 | PASS | Выход через трей завершил процесс при активной и приостановленной записях. После запуска восстановились библиотека, состояние паузы, выбор файлов, папка и прогресс; загрузка продолжилась, SHA-256 совпал. |
| M22 | PASS | Поиск и управление работали на установленном кандидате; фильтры прошли на диагностическом EXE. |
| M23 | PASS, diagnostic | Числовая сортировка по скорости, размеру и прогрессу прошла. |
| M24 | PASS, diagnostic | Общие скорости и счётчики сверены с тестовыми пирами. |
| M25 | PASS | Установленный кандидат в изолированном профиле восстановил 73% после перезапуска. При отключённом системном эффекте Windows основной экран и диалог настроек читаемы. При включённом эффекте на одном максимизированном белом холсте Paint при 73% окно визуально просвечивало и светлело, при 100% становилось равномерно тёмным; после сравнения 73% сохранены. Параметр Windows восстановлен в 1; основной профиль не затронут. |
| M26 | PASS | UI, параметры и состояния локализовались. Настоящее меню трея содержало пункт выхода на русском и английском. |
| M27 | PASS | Английский язык и непрозрачность 73% восстановились после перезапуска. |
| Q01 | PASS | Пять холодных запусков release EXE: 396, 539, 355, 581 и 356 мс; порог 3 с. |
| Q02 | PASS | После 30 с стабилизации пик WorkingSetPrivate дерева Frost/WebView2 — 90 533 888 байт при лимите 150 000 000. |
| Q03 | PASS | CPU 0,00% за 30,03 с и 27 выборок на 16 логических процессорах. |
| Q04 | PASS | NSIS 4 714 209 байт; SHA-256 приведён выше. |
| Q05–Q06 | PASS | 20 параллельных передач, 500 записей, поиск и удаление на установленной сборке. |
| Q07 | PASS | M21 прошёл на установленном кандидате, включая выход из настоящего меню трея. |
| Q08 | PASS | Полный диск проверен на отдельном NTFS FrostQA VHD 64 MiB. Установленный кандидат под обычным пользователем сообщил ошибку нехватки места, освободил активный слот и завершил повторную загрузку после удаления reserve; содержимое каждого файла совпало. VHD отключён и удалён; системный/загрузочный диск не затронут. |
| Q09 | PASS | Установка, запуск, обработчики torrent/magnet и удаление прошли под обычным пользователем. После проверки кандидат установлен повторно. |

### Команды, прогоны и ограничения

Q01–Q03: tests/integration/installed-resources.ps1 с release EXE. Остальные установленные сценарии запускались через tests/integration/native-smoke.ps1 с параметрами UseNativeTray и UseEdgeDirect, совместимым msedgedriver.exe и отдельными профилями. Q09: tests/integration/installed-standard-user.ps1 и tests/integration/associations.smoke.ps1. M17/M18: tests/integration/startup_notifications.smoke.mjs с диагностическим EXE. Пользователь вручную подтвердил работу автозагрузки M17; M18 подтверждён тестом и снимком Центра уведомлений Windows. M25: установленный %LOCALAPPDATA%\Frost\frost.exe с отдельным профилем; прозрачность 73% → 100% → 73%, повторный запуск при EnableTransparency=0 и сравнение при EnableTransparency=1 на белом холсте Paint. При выключенном эффекте основной экран и диалог читались; исходное значение системного параметра 1 восстановлено.

Q08 (3 декабря 2026 г., Windows 11 x64 26H2 build 26300.9974): повышенная PowerShell вызвала штатный tests/integration/full-volume.ps1 и создала отдельный expandable VHD 64 MiB; том был MBR/NTFS с меткой FrostQA, IsBoot=False и IsSystem=False. Установленный %LOCALAPPDATA%\Frost\frost.exe (1.0.0, 19 069 952 байта, SHA-256 8525A56AF2ADB64E7602D8C83AF3EE6FFEFCAAA6F981E9FDC0B706F32EBB0215) и неизменённый tests/integration/window.smoke.mjs запускались обычным пользователем; WebView2 обслуживал Edge WebDriver 158.0.4370.45. Прогон включал только full disk. Временно использовалась копия native-smoke.ps1 вне репозитория: она подставляла уже подготовленный VHD и откладывала его удаление до повышенной очистки; assertions окна и его зависимости были побайтно сверены с репозиторием. Тест вывел: «Q08: the full-volume error was reported and retry after freeing space verified every payload.» Лог: %TEMP%\frost-i15-q08-standard-mx7fqntc\standard-smoke-retry.log; smoke.stderr пуст. После теста VHD отключён и удалён, Test-Path=False; основной Frost PID 25680 остался запущен.

Установщик-кандидат Frost_1.0.0_x64-setup.exe: 4 714 209 байт, SHA-256 48FDDBF2A95A76CFCD81AA1FE51865BA973042DCC013A027C83382AA9C1AEFDD. Хэш установленного EXE отличается от release EXE (SHA-256 009337035939742CA49C124B63ED34B1A1891459129B9F0796840E6230732440) только тремя байтами embedded bundle marker: UNK → NSS; размер, версия 1.0.0 и COFF timestamp совпадают. Это соответствует патчингу типа bundle для NSIS; независимый QA считает связь установленного файла с кандидатом достаточной для функциональной приёмки.

Две ранние попытки Q08 не засчитаны: первая использовала неверный путь WebDriver, вторая завершилась тайм-аутом POST /session до запуска assertions. Успешный прогон выше разделил повышенное создание VHD и запуск приложения обычным пользователем.

Исправление QA-селектора трея сверено с фактическим UIA-именем «Frost Frost · Активные загрузки: 0»; после него recovery, tray и appearance на установленном кандидате прошли. Ошибки тестового сертификата HTTPS и локализации/поиска tray icon устранены в harness. Временный HTTPS-сертификат удалён из пользовательских хранилищ.

Независимый QA подтвердил хэш, размер, путь установки, неповышенный токен, результат Q08 и связь установленного EXE с NSIS-кандидатом. Reviewer независимо проверил итоговый diff и Graphify; блокирующих замечаний нет.

Итог: обязательная приёмка I15 закрыта; для M01–M27 и Q01–Q09 зафиксированы свидетельства. Выпуск не выполнялся: по AGENTS.md далее требуются Feature Freeze и независимый глубокий аудит перед отдельной релизной приёмкой.

## I15 — исходный прогон 2 декабря 2026 г.

Это историческая сводка до повторной приёмки 3 декабря; текущие результаты и статусы находятся в верхней части отчёта. Обязательная приёмка выпуска проводится только на Windows 11 x64.

Кандидат Frost 1.0.0 x64, NSIS SHA-256 `4484313FD56BDD450E3629178D5352CE7F298C113E69D5168C870C0251530715`. Среда Windows 11 26H2 x64 (26300.9974), AMD Ryzen 7 9700X, 16 логических процессоров.

- Q01 пройден для пяти отдельных пустых профилей. От запуска процесса до появления общей статистики в UI Automation прошло 701, 554, 598, 426 и 455 мс. Статистика появляется после успешных ответов IPC библиотеки и счётчиков. Системный файловый кэш между запусками не очищался.
- Q02 пройден для указанного кандидата по частному рабочему набору. После 30 с стабилизации за 30,81 с из 27 выборок пик суммы частных рабочих наборов Frost и шести процессов WebView2 составил 93 405 184 байта. Счётчик WorkingSetPrivate измеряет частные резидентные страницы. Дополнительно в отдельном прогоне сумма рабочих наборов с повторным учётом общих страниц достигла 393,41 МиБ, а частная выделенная память достигла 200,80 МиБ.
- Q03 пройден. После 30 с стабилизации за 30,92 с и 29 выборок загрузка CPU дерева Frost с учётом 16 логических процессоров составила 0,00% после округления.
- Q04 пройден. QA повторно сверил размер 4 723 828 байт и SHA-256 установщика.
- M19 и M20 повторены на установленной сборке через Windows Shell с явным ProgID. Оба источника приняты при холодном и повторном запуске.
- Повторно прошли 31 тест Rust, 50 тестов Vitest и тесты локального сида.
- Диагностический прогон `FROST_I11_ONLY=1` прошёл для M10–M12 и M22–M24. Подтверждены параллельные загрузки, продвижение очереди, контроль содержимого, поиск, фильтры, сортировка и статистика. При снятии лимита загрузка выросла с 261 725 до 34 434 615 Б/с, отдача с 261 644 до 39 465 670 Б/с.
- Q07/M21 открыт. Сквозной прогон на диагностической сборке из того же дерева (`custom-protocol,qa-controls`) подтвердил запуск интерфейса, отказ для повреждённых метаданных, недопустимого пути и дубликата, паузу и активную передачу. После вызова QA-обработчика выхода тест не дождался освобождения профиля за 25 с. Восстановление после выхода этим прогоном не подтверждено. Независимое ревью правок теста прошло. Тест теперь сохраняет первичную ошибку при сбое очистки WebDriver и проверяет выход без обращения к закрывающемуся WebView.
- Q05, Q06, Q08 и остальные сценарии M в работе. Для Q09 есть полный цикл установки и удаления на Windows 11 из I14.

### Дополнительные проверки ветки `codex/i15-acceptance`

| Среда и команда | Результат |
|---|---|
| Linux x64, Node.js 24.22.3, `npm test` и `npm run build` | Прошли 50 тестов Vitest и production-сборка интерфейса. |
| Linux x64, `node --test tests/integration/swarm.test.mjs` | Прошли 5 тестов стенда. Новый тест подтвердил, что локальный сид исчезает из ответа трекера, разрывает соединение, затем принимает нового пира на прежнем адресе. |
| Chromium 156, 800 × 500, тестовые ответы IPC | Отобразились 500 записей. Поиск нашёл нужную запись, действие удаления и сброс фильтра обновили список. Переключение RU/EN и непрозрачности отобразилось в окне. Сохранённые настройки применились после перезагрузки страницы, отмена вернула сохранённые значения. |
| Повтор на `a1a9c7c`, Linux x64, 3 декабря 2026 г. | Прошли 50 тестов Vitest, сборка интерфейса, 6 тестов стенда Node.js и синтаксический разбор 12 сценариев PowerShell. В Chromium с тестовыми ответами IPC повторно прошли отрисовка 500 записей, поиск, удаление, RU/EN, непрозрачность, сохранение и отмена настроек. |
| [Windows Server 2022, GitHub Actions, `a2d9ea9`](https://github.com/evgen8246/Frost/actions/runs/46992659099) | Прошли Rust-тесты и сборка в обычной и диагностической конфигурациях. WebDriver 158 отказался открыть сессию с WebView2 131.0.2903.86 до начала сценариев. В CI добавлен подбор драйвера по установленному WebView2. |
| [Windows Server 2022, GitHub Actions, `dd8e80b`](https://github.com/evgen8246/Frost/actions/runs/46993451891) | Подбор WebDriver прошёл. Из четырёх нативных сценариев ошибка зарегистрирована только в сценарии передач: команда WebDriver ожидала ответ при закрытии WebView и завершилась по тайм-ауту. Стенд прошёл потерю и возврат сида, нагрузку 20/500 и восстановление после заполнения отдельного VHD. |
| [Windows Server 2022, GitHub Actions, `83b662f`](https://github.com/evgen8246/Frost/actions/runs/46994479928) | Отдельные сценарии UDP, DHT, PEX, оформления, потери сида, нагрузки 20/500 и заполнения диска прошли. После отправки команды выхода без ожидания ответа WebView процесс Frost всё ещё работал через 25 с. Для поиска причины добавлен журнал этапов выключения в QA-сборке. |
| [Windows Server 2022, GitHub Actions, `0b13874`](https://github.com/evgen8246/Frost/actions/runs/46995603254) | Семь независимых сценариев снова прошли. Журнал зависшего процесса содержит запрос из трея, `ExitRequested` и финальный `Exit`. Завершение остановки библиотеки не зарегистрировано. В `696cf97` остановка перенесена из финального обработчика в асинхронную задачу, пока цикл событий окна ещё работает. |
| [Windows Server 2022, GitHub Actions, `436f7f6`](https://github.com/evgen8246/Frost/actions/runs/46996664715) | Прошли Rust, Vitest, сборки и все восемь нативных сценариев. Полный сценарий передач подтвердил выход старого PID через обработчик трея, восстановление активной и приостановленной записей, сохранение выбранных файлов и пользовательской папки, совпадение SHA-256. Исправление Q07/M21 подтверждено на этой диагностической среде. Повтор на Windows 11 x64 открыт. |
| [Windows Server 2022, GitHub Actions, `144d6c4`](https://github.com/evgen8246/Frost/actions/runs/46998778091) | Прошли все 12 независимых нативных сценариев, включая восстановление, действия с торрентами, очередь и статистику с сидом и неполным пиром, трей, потерю сида, нагрузку 20/500, полный диск, HTTPS, UDP, DHT, PEX и оформление. Сборки и юнит-тесты также прошли. |
| [Windows 11 Enterprise Evaluation x64 в KVM, GitHub Actions, `0b13874`](https://github.com/evgen8246/Frost/actions/runs/46995603501) | Собран NSIS, гостевая Windows загрузилась, проверка версии и архитектуры прошла, NSIS завершил установку с кодом 0. PowerShell 5 остановился при разборе сценария ассоциаций. tauri-driver завершался до старта сценариев. Следующая гостевая сборка использует PowerShell 7. |
| [Windows 11 Enterprise Evaluation 26H2 x64, 26300.9457, `436f7f6`](https://github.com/evgen8246/Frost/actions/runs/46996664713) | Установлен кандидат NSIS размером 4 733 682 байта, SHA-256 `6F349CAF8308D5A9518E870F8174AA098B4A76636B8B92B42055DB7BD11C170C`. Стенд остановился на пустом HWND при замере старта и на пустом ответе локальной раздачи в проверке ассоциаций. tauri-driver не ответил на проверку готовности. Добавлены проверка нулевого HWND, явный рабочий каталог раздачи и прямой Edge WebDriver для гостевой машины. |

Для проверки Q07 стенд удерживает недостающую часть до повторного запуска Frost, отслеживает завершение исходного PID и проверяет содержимое обоих файлов. Для Q05/Q06 он создаёт 500 записей через штатный IPC, удерживает 20 одновременных загрузок и проверяет поиск и удаление из интерфейса. Для Q08 добавлены сценарии отключения локального сида и нехватки места на отдельном тестовом VHD. Обязательные результаты по этим критериям ещё предстоит подтвердить на кандидате Windows 11 x64.

Гостевой прогон Windows 11 использует Edge WebDriver с параметрами WebView2 напрямую, поскольку tauri-driver в первом гостевом прогоне завершался до подключения. На Windows Server основной набор продолжает работать через tauri-driver. Совместимость параметров запуска проверяется отдельным тестом.

### Статус обязательных сценариев I15 на 2 декабря (исторический)

| Критерии | Свидетельство по состоянию на 2 декабря |
|---|---|
| M01–M08 | В диагностическом прогоне I15 повторены начальная передача, пауза и отказы для некорректных источников. Полная последовательность вместе с восстановлением, выбором файлов и действиями с данными остаётся открытой. |
| M09, M13–M14 | Есть результаты прежних контрольных прогонов HTTP, HTTPS, UDP, DHT, PEX и статистики. Требуется повтор на кандидате, включая наблюдение известного сида и неполного пира. |
| M10–M12, M22–M24 | Целевой прогон I15 прошёл на диагностической сборке. Результат переноса на установленный кандидат открыт. |
| M15–M18 | Требуются повтор операций с нативным треем, проверка автозапуска при фактическом входе в Windows и проверка показа уведомления Windows. |
| M19–M20 | Пройдены на установленном кандидате через Shell с явным ProgID. Прямой сценарий выбора Frost в Проводнике остаётся открытым для M19. |
| M21, Q07 | Открыты. Требуется выход через трей и восстановление приостановленной и активной записей, выбранных файлов, папки и прогресса. |
| M25–M27 | Прошли прежний диагностический прогон оформления и проверка интерфейса в Chromium. Требуется прогон кандидата с системной прозрачностью, меню трея RU/EN и перезапуском. |
| Q01–Q04, Q09 | Есть результаты по исходному SHA-256 кандидата на Windows 11 x64. Повтор для сборки с исправлением выхода открыт. |
| Q05, Q06, Q08 | Открыты. Требуются измерения под нагрузкой и результаты проверок отказов на кандидате Windows 11 x64. |

Решение о выпуске открыто.

## I14 — кандидат от 2 декабря 2026 г.

Frost 1.0.0 x64, release без qa-controls. Локальный файл `E:\Frost-Build\target\release\bundle\nsis\Frost_1.0.0_x64-setup.exe`.
SHA-256 `4484313FD56BDD450E3629178D5352CE7F298C113E69D5168C870C0251530715`.

После сообщения пользователя о сбое запуска подтверждены нулевые байты в начале файла сессии. При ошибке десериализации librqbit Frost сохраняет исходный файл под именем `session.invalid-*.json` и один раз повторяет запуск. Регрессионный тест проверил запуск, предупреждение и сохранность копии. Повторная сборка NSIS и тесты Rust (31/31) прошли. Независимое ревью блокеров не выявило. Запуск пересобранного установщика в профиле пользователя ещё не проверен.

Первую сборку остановило несовпадение версий Tauri. После согласования JS API 2.12.5 с Rust 2.12.7 прошли сборка интерфейса и `npm run tauri -- build --bundles nsis -- --locked --offline`. В release EXE проверено имя актуального JS-файла. Прошли `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml` (30/30), `npm test` (50/50) и проверка типов.

Независимое ревью выявило лишние знаки доллара в кавычках NSIS и риск потери ошибки при переходе очереди к следующему источнику. Исправлены команды открытия, значок и сравнения при удалении. Очередь ждёт очистки общего сообщения об ошибке. Добавлены регрессионные тесты очереди и текста команд обоих обработчиков. IPC соответствует контракту. Повторное ревью блокеров не выявило.

| Сценарий | Результат |
|---|---|
| Q04 | Пройден. 4 723 828 байт, меньше 30 МБ. WebView2 загружается при необходимости. |
| M19 | Пройден через Windows Shell с явным ProgID Frost. Предпросмотр локального .torrent с пробелами и кириллицей открылся при холодном запуске и в уже работающем Frost. Ручной выбор через Проводник отдельно не проверялся. |
| M20 | Пройден через Windows Shell с явным ProgID Frost. Предпросмотр magnet с параметрами xt и tr открылся при холодном запуске и в уже работающем Frost. |
| Q09 | Пройден для I14 на Windows 11 x64 (сборка 26300), под основной учётной записью с неповышенным токеном. |

Windows Sandbox отсутствует. Для проверки Q09 пользователь разрешил использовать основную учётную запись. Приёмка выпуска остаётся задачей I15.

### Проверка установленной сборки

Установленный EXE совпадает с пересобранным кандидатом с учётом метки NSIS. В отдельном профиле с нулевым `session.json` установленный Frost открыл главное окно и сохранил повреждённый файл размером 478 байт.

QA сверил размер и SHA-256, команды обоих обработчиков в HKCU и манифесты установщика и деинсталлятора (`asInvoker`). На Windows 11 под неповышенным токеном прошли удаление, повторная установка и запуск Frost. После удаления отсутствовали EXE и оба ProgID. Установка восстановила обе команды с кавычками вокруг пути к EXE и аргумента. Выбор обработчиков по умолчанию сохранился. После прогона Frost установлен.

Независимый smoke `tests/integration/associations.smoke.ps1` вызвал оба зарегистрированных обработчика через ShellExecuteExW на изолированном профиле. UI Automation подтвердила предпросмотры обоих источников в каждом режиме. При повторном открытии источник принял исходный процесс. Приложения по умолчанию в Windows остались прежними.

## Предыдущие проверки

Сквозная приёмка I09 (M10–M12) и I10 (M09, M13–M14, M24) запланирована на общий прогон. Для I10 прошли сборка фронтенда и сборка Rust с `custom-protocol --offline --locked`. Общая статистика берётся из сетевых счётчиков текущей сессии librqbit. DHT, PEX, получение метаданных magnet без трекера и соответствие показаний фактическому обмену предстоит проверить на тестовых раздачах. Юнит-тесты не запускались по указанию пользователя.

## I01. Нативное окно

Сборка Frost 1.0.0, отладочный Windows x64 EXE со встроенным интерфейсом. Проверено локально 30 ноября 2026 года через WebView2 и Edge WebDriver 158.0.4370.45.

| Проверка | Результат |
|---|---|
| `npm test` | Четыре юнит-теста прошли. Проверены маршрутизация каждой команды окна и отклонение команды. |
| `npm run build` | TypeScript и Vite собрали фронтенд. |
| `cargo test --offline --locked --manifest-path src-tauri/Cargo.toml` | Нативный код скомпилирован. Собственной логики Rust для юнит-тестирования в I01 нет. |
| `cargo build --offline --locked --features custom-protocol --manifest-path src-tauri/Cargo.toml` | Получен Windows EXE со встроенным фронтендом. |
| `node tests/integration/window.smoke.mjs <frost.exe>` | Реальный WebView2 показал заголовок Frost и пустую библиотеку. Кнопка развернула окно и вернула прежний размер. |
| `node --test tests/integration/swarm.test.mjs` | Два теста стенда прошли. Трекер вернул локальный сид, который передал две проверенные части. |

### Код-ревью

- Добавлено разрешение для нативной команды разворачивания при двойном щелчке по заголовку. После правки повторно собран EXE. Автоматическая проверка покрыла разворачивание и восстановление через кнопку. Двойной щелчок отдельно не проверялся.
- Убраны преждевременные права диалога, регистрации ассоциаций и протокола Magnet. Черновик фоновой интеграции сохранён отдельно от действующей точки входа.
- Из CI удалены вызовы отсутствующего E2E-пакета и преждевременная сборка установщика. Локальные эквиваленты текущих шагов CI выполнены. GitHub Actions не запускался.

Открытых блокирующих замечаний по I01 нет. Сценарий скачивания начнёт проверяться в I02. Проверка на второй версии Windows и приёмка установщика входят в последующие итерации.

## I02. Загрузка локального .torrent

Проверено 30 ноября 2026 года на локальном Windows x64 с librqbit 8.1.1. Сид и HTTP-трекер работали на loopback. Для проверки использовалась отдельная папка профиля.

| Проверка | Результат |
|---|---|
| `npm test` и `npm run build` | Семь юнит-тестов прошли. Добавлены тесты двоичных единиц, промежуточного прогресса и неизвестного размера. TypeScript и Vite собрали интерфейс. |
| `cargo test --offline --locked --manifest-path src-tauri/Cargo.toml` | Два Rust-теста прошли. Проверены обычные имена и недопустимые имена Windows. |
| Нативная сборка с `custom-protocol` | Windows EXE собран со встроенным интерфейсом. |
| `node --test tests/integration/swarm.test.mjs` | Два теста тестового сида и трекера прошли. |
| `window.smoke.mjs <frost.exe> <профиль>` | Окно показало промежуточный прогресс и 100%. SHA-256 обоих файлов совпал с оригиналом. Дубликат, повреждённые метаданные и путь с альтернативным потоком Windows отклонены. При совпадении имени папки существующий файл сохранился. |

### Код-ревью

- Проверены границы записи. Движок получает проверенные байты метаданных и новый каталог назначения. После замечаний ревью добавлена проверка конечного каталога Frost на reparse point и убрано преобразование пути с потерей символов. Проверка повторно прошла для обычного каталога и конфликта имён. Сценарий с реальным junction отдельно не воспроизводился.
- Проверено, что повторное добавление не создаёт вторую запись и что интерфейс получает размер и прогресс от движка. Замечаний, блокирующих I02, нет.

Сквозной сценарий передавал путь в IPC-команду из реального окна. Системный диалог выбора файла отдельно не автоматизирован. В этой сборке используется каталог по умолчанию и передаются все файлы раздачи. DHT, сохранение сессии и дальнейшие операции с торрентом запланированы на соответствующие итерации.

## I03. Пауза, возобновление и удаление записи

Проверено 30 ноября 2026 года на локальном Windows x64 с librqbit 8.1.1 и WebView2. Для каждого сквозного прогона использовался отдельный профиль.

| Проверка | Результат |
|---|---|
| `npm test` и `npm run build` | Девять юнит-тестов прошли. Добавлены тесты доступности действий в разных состояниях и отображения 100% у приостановленной завершённой раздачи. TypeScript и Vite собрали интерфейс. |
| `cargo test --offline --locked --manifest-path src-tauri/Cargo.toml` | Три Rust-теста прошли. Добавлен тест разбора шестнадцатеричного infohash и отклонения других идентификаторов. |
| Нативная сборка и тесты сида | Windows EXE собран со встроенным интерфейсом. Оба интеграционных теста стенда прошли. |
| Сквозной тест окна | Пауза сохранила промежуточный прогресс и остановила отправку блоков тестовым сидом. Повторная команда паузы завершилась успешно. Возобновление довело загрузку до 100%. Пауза после завершения оставила 100% в интерфейсе. |
| Сквозной тест удаления | Запрос на удаление данных отклонён на стороне Rust. После нажатия безопасного действия запись исчезла из списка, SHA-256 обоих файлов совпал с оригиналом. Контрольный файл в соседней папке сохранился. |

### Код-ревью

- Проверены гонки между добавлением, паузой, возобновлением и удалением. Команды изменения библиотеки выполняются последовательно, повторная пауза и повторное безопасное удаление допускаются.
- Исправлено отображение прогресса завершённого торрента после паузы. Добавлены юнит-тест и проверка реального окна. После ревью сквозной сценарий повторно прошёл со сверкой счётчика отправленных блоков.

Открытых блокирующих замечаний по I03 нет. Автоматическое восстановление после перезапуска относится к I04. Удаление данных с диска относится к I07.

## I04. Восстановление после перезапуска

Проверено 30 ноября 2026 года на Windows x64 с librqbit 8.1.1, WebView2 и локальным сидом. Два последовательных запуска Frost использовали один временный профиль.

| Проверка | Результат |
|---|---|
| Юнит-тесты Rust и TypeScript | 4 теста Rust и 9 тестов TypeScript прошли. Новый Rust-тест подтвердил, что второй владелец профиля получает отказ и что профиль открывается после выхода первого. |
| Нативная сборка и сквозной тест | Windows EXE собран. Frost закрылся на 50% загрузки. Новый процесс восстановил запись, статус «Пауза» и те же 50% после удаления исходного `.torrent`. |
| Возобновление и сохранность данных | Сид прислал ровно одну недостающую часть. Файлы завершились в исходном каталоге, SHA-256 обоих совпал с эталоном. После удаления записи файлы сохранились. |

### Код-ревью

- Устранён повторный вызов выхода из обработчика запроса на выход. Остановка librqbit выполняется в обработчике завершающего события Tauri под той же блокировкой, что и изменения библиотеки.
- Процесс держит файловую блокировку профиля до завершения, чтобы два экземпляра не записывали одну сессию одновременно.
- Сценарий проверки перезапуска выполняется в одном тесте, который держит сид активным во время обоих запусков. Проверка промежуточного прогресса использует состояние движка, а SHA-256 сверяется после завершения загрузки.

Хранилище сессии реализовано на встроенном механизме librqbit с JSON и картой частей. SQLite остаётся в плане для настроек и очереди. Проверка покрывает штатное закрытие приложения.

## I05. Выбор файлов и папки

Проверено 30 ноября 2026 года на Windows x64 в WebView2 с локальным сидом.

| Проверка | Результат |
|---|---|
| Юнит-тесты | Прошли 5 тестов Rust и 10 тестов TypeScript. Проверены пустой выбор, неизвестные индексы и индексы с пропусками. |
| Сборка | TypeScript и Vite собрали интерфейс. Получен Windows EXE. |
| Предпросмотр и частичная загрузка | Через IPC из WebView2 получены два файла и отправлен выбор второго. Сид передал одну часть. Второй файл сохранился в указанной папке, SHA-256 совпал. Первый файл остался пустым. |
| Некорректные запросы | Отклонены пустой выбор, индекс за пределами списка, несовпадающий infohash и папка с компонентом родительского каталога. Прежние проверки опасного имени файла, дубликата и перезапуска снова прошли. |

Ревью проверило единый разбор метаданных для предпросмотра и загрузки, привязку выбора к проверенному infohash и создание нового подкаталога в выбранной папке. Системные диалоги выбора файла и папки в этом прогоне не автоматизированы. Для невыбранных файлов движок может создавать пустые заготовки. Общие части на границах файлов проверками I05 не покрыты.

## I06. Magnet и перетаскивание

Сквозная проверка повторена 1 декабря 2026 года на Windows x64 в WebView2 с локальным трекером и сидом. Сборка прошла 6 юнит-тестов Rust и 11 юнит-тестов TypeScript.

- **Magnet.** Ссылка введена в интерфейсе. Сид передал метаданные один раз. Предпросмотр появился без создания задания. После снятия отметки с первого файла Frost получил ровно одну часть и записал второй файл. Содержимое совпало с эталоном.
- **Перетаскивание.** Синтетическое событие отправлено через зарегистрированный обработчик Tauri. Frost открыл предпросмотр локального `.torrent`. Физическое перетаскивание из Проводника отдельно не проверялось.
- **Регрессии.** Повторно прошли загрузка выбранного файла в указанную папку и восстановление незавершённой загрузки после перезапуска.

Ревью проверило ограничение времени получения метаданных, игнорирование диапазонов файлов из ссылки и повторное использование метаданных при подтверждении загрузки. В тесте исправлено чтение неперечисляемых свойств Tauri, через которые зарегистрированы обработчики. Повторный прогон прошёл. Magnet без трекера требует поддержки DHT, запланированной на I10.

## I07. Перепроверка и удаление скачанных файлов

1 декабря 2026 года на Windows x64 прошли 8 тестов Rust, 13 тестов TypeScript, 2 теста локального сида и сквозной тест в WebView2. Перепроверка перекачала ровно одну повреждённую часть и восстановила SHA‑256. Для приостановленной записи сохранились папка, выбор файлов и пауза. Отмена удаления сохранила оба файла. Подтверждение удалило файлы раздачи и сохранило посторонний файл в той же папке.

При ревью проверены границы удаления, блокировка проверенных путей через файловые дескрипторы Windows и повтор перепроверки по журналу. Ошибки действий выводятся в главном окне, даже если запись исчезла из списка. Принудительное завершение в момент перепроверки отдельно не проверялось.

## I08. Фон и трей — приёмка пройдена

Проверено 1 декабря 2026 года на Windows x64, WebView2 и Edge WebDriver 158.0.4370.45, на Frost 1.0.0 с librqbit 8.1.1 и отдельным временным профилем.

| Проверка | Результат |
|---|---|
| `npm test` | 15 тестов прошли. Проверена маршрутизация оконных действий на `hide` и ошибка отклонённой команды. |
| `npm run build` | TypeScript и Vite собрали production UI. |
| `cargo test --offline --locked --no-default-features --manifest-path src-tauri/Cargo.toml` | 10 Rust-тестов прошли. |
| `cargo test --offline --locked --features qa-controls --manifest-path src-tauri/Cargo.toml` | 10 Rust-тестов прошли. |
| Windows-сборка | Успешно собраны конфигурации `custom-protocol` с выключенными и включёнными `qa-controls`. Проверку делал в отдельном `src-tauri/target`, не останавливая уже запущенный пользовательский экземпляр из `E:\Frost-Build`. |
| `node --test tests/integration/swarm.test.mjs` | Три теста стенда прошли. Новый тест проверяет, что удержанный второй кусок отправляется после открытия gate. |
| Полный `window.smoke.mjs` для I02–I08 | Повторно прошли загрузка/восстановление, перепроверка и удаление, выбор файлов, Magnet/drop, скрытие окна, pause/resume в фоне, завершение передачи и повторное открытие окна. Виден тот же PID и профиль; SHA-256 скачанных файлов совпал. |
| Ручная проверка native tray menu | Пользователь сообщил, что проверил все пункты настоящего меню в QA-сборке и они работают как задумано. Точная версия Windows и номер сборки в сообщении не указаны. |

Кнопка «Закрыть» скрывает окно через Tauri `hide`; системный `CloseRequested` для окна `main` также сначала отменяет закрытие, затем скрывает окно. Сквозной тест сверяет видимость через `plugin:window|is_visible` в том же WebDriver-сеансе и проверяет процесс снаружи по блокировке профиля. Старый тест через `Process.MainWindowHandle` показывал неправильный HWND, поэтому его удалили.

Тест стенда удерживает запрос второго куска до pause/resume, чтобы отключение peer не теряло отложенный ответ, привязанный к уже закрытому сокету. Это устранило гонку тестового сида; изменений в движке не потребовалось.

### Код-ревью

- Проверены обработчик закрытия, scope Tauri capability и единая функция `run_tray_action`. В production-конфигурации QA-команда возвращает ошибку без побочных действий; `qa-controls` включается отдельным флагом.
- Проверены Rust и TypeScript тесты, контракт API не менялся. Блокирующих замечаний к коду нет.
- `rustfmt --check --edition 2021 --config skip_children=true src-tauri/src/main.rs` прошёл. Полный `cargo fmt --check` показывает прежние несформатированные участки `src-tauri/src/transfer.rs`; файл не менялся в I08 и его массовое форматирование не включалось в эту итерацию.

### Итог приёмки

Пользователь вручную проверил пункты настоящего Windows tray menu в QA-сборке Frost и сообщил, что они работают как задумано. Это подтверждает связь пунктов меню с нативными обработчиками. Ручной результат сообщён пользователем; отдельная запись экрана, точная версия Windows и номер сборки не сохранены.

Эффекты скрытия окна и передачи в фоне, общей паузы и возобновления, выхода и восстановления отдельно проверены полным WebDriver smoke через QA-only IPC, вызывающий те же обработчики. Ручная проверка подтверждает меню, а smoke — поведение приложения. I08, сценарии M15/M16 и повтор M21 приняты; I09 не начата. Приёмка выпуска остаётся впереди по плану.

## I11. Поиск, фильтры и сортировка библиотеки — приёмка пройдена

Сборка интерфейса `npm run build` и проверка синтаксиса `window.smoke.mjs` прошли. В сценарии реального окна добавлены фильтры завершённых и ожидающих загрузок, проверка стрелок очереди при скрытых строках и сортировка трёх разных размеров. Проверки обеих скоростей есть в юнит-тестах.

M22–M23 прошли в контрольном прогоне на Windows, описанном ниже. При ревью сверены сохранение порядка очереди, работа фильтров независимо от поиска и числовая сортировка. Тесты I11 и результаты прогона покрывают сортировку по скорости загрузки и отдачи, размеру и прогрессу.

### Выборочный прогон юнит-тестов I09–I11

Прошли 24 теста TypeScript для настроек очереди, действий со строками, ETA и представления библиотеки. Прошли 7 тестов Rust для очереди, лимитов и совместимости профилей. Ранее принятые сценарии и сквозные проверки не повторялись. Подключение через DHT, PEX и трекеры этим прогоном не проверялось.

### Дополнительные проверки I10

Прошли тест локального HTTP-трекера и сида на стенде Node.js и тест Rust `reports_bytes_per_second`. Первый проверяет стенд отдельно от Frost, второй проверяет пересчёт скорости в байты в секунду. Сквозная проверка I10 для DHT, PEX, HTTPS и UDP остаётся открытой.

### Совместная проверка на Windows

Свежая сборка с `custom-protocol,qa-controls` прошла целевой прогон `FROST_I11_ONLY=1` на отдельном профиле. Frost загрузил три приватные раздачи с локального HTTP-трекера, проверены содержимое файлов, параллельная передача и порядок запуска (M10/M12). Прошли поиск, фильтры и границы стрелок очереди (M22), сортировка по размеру и прогрессу (часть M23).

Первый полный прогон остановился по тайм-ауту WebDriver после проверки окна. Для проверки библиотеки и статистики использован последующий целевой прогон.

В целевой прогон добавлены проверки сортировки по скорости загрузки и отдачи в обоих направлениях, наличия скорости во время передачи и совпадения счётчиков байтов с показаниями тестовых пиров. Синтаксис сценария проверен. Новые проверки ещё не запускались.

I10/M13: при отсутствии живой статистики Frost передаёт `peers: null` и показывает «—». Измеренный ноль отображается как `0`. Добавлена проверка активной и ожидающих строк в сценарии окна. Сборка интерфейса и оба юнит-теста Rust для скорости, ETA и ratio прошли. Новый сценарий окна ещё не запускался.

I10/M09, UDP: целевой прогон `FROST_UDP_ONLY=1` прошёл на свежей QA-сборке Windows и отдельном профиле. Приватная раздача содержала только локальный UDP-трекер. Трекер подтвердил запрос с ожидаемым infohash и вернул адрес сида. Frost завершил загрузку, содержимое обоих файлов совпало. Для HTTPS, DHT и PEX отдельные прогоны ещё открыты.

### Контрольные прогоны I10–I11 на Windows

На одной QA-сборке Frost с отдельным профилем для каждого сценария получены следующие результаты:

| Сценарий | Результат |
|---|---|
| M09 DHT | Magnet без трекера получил адрес сида от локального DHT-узла. Стенд зарегистрировал поиск нужного infohash, обращений к HTTP-трекеру не было. Загруженные файлы совпали. |
| M09 HTTPS | Приватная раздача использовала только локальный HTTPS-трекер. Он вернул адрес сида, файлы совпали. Временный сертификат доверия и ключ удалены после прогона. |
| M09 PEX | Трекер объявил только начального пира. Тот сообщил адрес сида через `ut_pex`. Frost запросил у сида части, SHA-256 файлов совпал. |
| M13–M14 | Во время загрузки Frost сообщил о подключённом пире, у ожидающих торрентов число пиров осталось неизвестным. ETA соответствовала оставшемуся объёму и скорости, ratio соответствовало счётчикам байтов. Число сидов остаётся неизвестным, когда движок его не предоставляет. |
| M22–M24 | Прошли поиск, фильтры, сортировка по размеру, прогрессу и обеим скоростям. Суммарные скорости были ненулевыми в активной фазе. Приращения счётчиков загруженных и отданных байтов совпали с показаниями тестовых пиров. |

В контрольном прогоне M11 локальный стенд измерил 261 727 Б/с при загрузке и 262 030 Б/с при отдаче с лимитом 256 КиБ/с. После снятия лимитов темп в обоих направлениях вырос. Проверки установщика остаются частью приёмки выпуска.

## I12. Язык и оформление

Сборки интерфейса и Windows с `custom-protocol,qa-controls` прошли. На свежей сборке в отдельном профиле прошёл `appearance.smoke.mjs`: изменились цвет поверхности и язык интерфейса, подтвердились английские подписи параметров и состояний торрента, после перезапуска восстановились английский язык и 73% непрозрачности. Реальный Acrylic при отключении системных эффектов и подписи нативного меню трея пока не проверены.

| Критерий | Проверка |
|---|---|
| M25 | Изменить прозрачность окна и вернуть непрозрачный режим. Затем отключить «Эффекты прозрачности» в Windows и убедиться, что основной текст и диалоги читаются даже при ранее сохранённой прозрачности. Повторить с включённым системным эффектом. |
| M26 | Переключить русский на английский и обратно. Проверить библиотеку, список передач, диалоги добавления и настроек, а также фактическое меню трея и его подсказку. |
| M27 | Сохранить английский язык и значение прозрачности, отличное от значения по умолчанию. Выйти из Frost через меню приложения, запустить с тем же профилем и проверить окно, трей и значения в настройках. |

## I13. Автозапуск и уведомления

| Критерий | План проверки |
|---|---|
| M17 | В отдельной учётной записи Windows включить автозапуск и повторно войти. Frost должен запуститься в фоне, а окно должно открываться из трея. Затем выключить автозапуск и повторить вход: процесс Frost не должен запуститься автоматически. |
| M18 | Запустить незавершённую тестовую раздачу, скрыть окно и дождаться конца загрузки. При включённом параметре проверить одно уведомление с названием торрента. Отключить параметр и повторить с другой раздачей. Перезапуск с уже завершёнными записями не должен повторить уведомления. |

Оба сценария остаются открытыми до проверки Windows. Изолированный тестовый профиль не должен изменять автозапуск обычного профиля пользователя.

Сборка интерфейса и два юнит-теста TypeScript, проверяющие сохранение фоновых настроек, прошли. Переключатели доступны на русском и английском.

Сборка Windows с `custom-protocol,qa-controls` прошла. Прошли три выбранных юнит-теста Rust: кавычки в команде фонового запуска, раздельные настройки тестовых профилей и подавление повторных уведомлений. Удаление записи автозапуска и регистрации источника уведомлений при деинсталляции нужно проверить в I14.

Часть M17 прошла через WebDriver на отдельном профиле. При запуске с `--background` Frost сообщил, что главное окно скрыто. QA-команда, вызывающая обработчик «Открыть Frost» из трея, сделала окно видимым. Вход в Windows этим прогоном не проверялся.

## 4 декабря 2026 г. — Liquid Glass, первый этап

Базовый SHA `5da32e6`, ветка `codex/frost-liquid-glass`. Проверен рабочий diff первого этапа. Среда: Windows build 26300, Microsoft Edge 158.0.4370.45.

| Проверка | Результат |
| --- | --- |
| `npm run build` | Прошла проверка типов и production-сборка. |
| `npm test` | 51/51. Проверены в том числе счётчики фильтров и отсутствие действий для невидимого выбранного торрента. |
| `node --test tests/integration/swarm.test.mjs tests/integration/webdriver.test.mjs` | 7/7 с доступом к временным портам localhost. |
| `node --check tests/integration/appearance.smoke.mjs` и `node --check tests/integration/window.smoke.mjs` | Синтаксис обновлённых нативных сценариев проверен. |
| Edge, production-сборка с подменой Tauri IPC | При 800 × 500 и 1100 × 720 проверены обе темы, отсутствие горизонтального переполнения, клавиатурный выбор, фильтрация, защита от устаревшего ответа со списком файлов, действие для выбранной записи, отмена подтверждения удаления и открытие настроек. Фикстура в `.qa-tmp/liquid-glass-ui/check.html`. |
| Независимая QA в Edge, светлая тема, 800 × 500 | Восемь действий видны сразу и доступны при прокрутке подробностей. Длинное имя сокращается в строке и помещается в три строки инспектора. Диалоги помещаются в окне. Расчётная контрастность основного текста в диалоге удаления — 15,21:1, кнопки удаления — 7,44:1. Фикстура в `.qa-tmp/liquid-glass-ui/narrow-independent-final.html`. |

Независимое ревью выявило автоматическую смену цели действий и длинную цепочку Tab. Выбор закреплён за ID до явного выбора другой записи, список использует одну остановку Tab и стрелки. После независимой проверки длинного названия кнопки закреплены внизу панели сведений, её содержимое прокручивается отдельно. На диагностическом EXE сценарий torrent actions прошёл, а appearance завершился ошибкой восстановления светлой темы. Итоговый код сценария очереди не зафиксирован. Установщик нового интерфейса не проверялся. Подробности в [передаче задачи](handoffs/2026-12-05-issue-6-01.md). Опубликованный EXE 1.0.1 содержит предыдущий интерфейс.

## 5 декабря 2026 г. — Liquid Glass, восстановление темы и нативные проверки

Проверенный код — `3490c5d0ed8db56d39bb367479311c78a2b014e0` в ветке `codex/frost-liquid-glass` (диагностический EXE SHA-256 `69C5A23636ED7B68B8DFF861224D1000D3E1ADE33024C38C3306646D113F8A4A`). Среда: Windows 11 x64 сборка 26300, Node v24.22.0, Rust/Cargo 1.100.1, `msedgedriver` 158.0.4370.45, WebView2 158.0.4370.61.

Причины прошлых сбоев:

- `msedgedriver` (как напрямую, так и через `tauri-driver`) при каждом `POST /session` запускает WebView2 с одноразовым `--user-data-dir` (`Temp\scoped_dir...\EBWebView`), игнорируя `WEBVIEW2_USER_DATA_FOLDER` и `--user-data-dir` в аргументах. Из-за этого `localStorage` очищался между перезапусками сессии. Тема (`"dark"` / `"light"`) перенесена в SQLite (`Settings.theme` + команда `set_theme`) с сохранением кэша в `localStorage` и обратной совместимостью профилей без поля `theme`.
- Под Windows PowerShell 5.1 (`powershell.exe`) `Start-Process ... -PassThru` с перенаправлением вывода оставлял `$testProcess.ExitCode` пустым (`$null`), из-за чего в журнале появлялось `Node smoke process exited with code .` и проходящий сценарий отмечался как упавший. В `tests/integration/native-smoke.ps1` добавлены `$null = $testProcess.Handle` и `WaitForExit()`.

| Проверка | Результат |
| --- | --- |
| `npm.cmd test` | PASS, Vitest 51/51 (9 файлов). |
| `node --test tests/integration/swarm.test.mjs tests/integration/webdriver.test.mjs` | PASS, 7/7. |
| `npm.cmd run build` | PASS, `tsc --noEmit` и `vite build`. |
| `cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --features qa-controls` | PASS, Rust 38/38 (включая `theme_persists_across_store_reopen` и обратную совместимость `Settings::from_saved`). |
| `cargo build --locked --offline --manifest-path src-tauri/Cargo.toml --features custom-protocol,qa-controls` и `--features custom-protocol` | PASS. |
| `rustfmt --check --edition 2021 --config skip_children=true src-tauri/src/main.rs` и `git diff --check` | PASS. Полный `rustfmt --check` без `skip_children` по-прежнему указывает на ранее неформатированные участки `actions.rs`/`queue.rs`. |
| `native-smoke.ps1 -UseEdgeDirect -Cases @('appearance', 'queue and statistics', 'torrent actions')` | PASS, все 3 сценария с кодом `0` (включая `appearance` M25–M27, `queue and statistics` M10–M12/M22–M24 и `torrent actions`). |
| `native-smoke.ps1 -TauriDriver ... -Cases @('appearance')` | PASS, код `0`. |
| `native-smoke.ps1 -UseEdgeDirect -Cases @('outage', 'capacity', 'UDP', 'DHT', 'PEX', 'recovery', 'tray')` | PASS, все 7 сценариев с кодом `0` (`outage` Q08, `capacity` Q05/Q06, `UDP`, `DHT`, `PEX`, `recovery` M21, `tray` M15–M16). |
| [Windows verification #78](https://github.com/evgen8246/Frost/actions/runs/47558848295) на `ff00cf4` | PASS (7m 40s), полный CI на `windows-2022` (включая `full disk`, `HTTPS`, `tauri-driver` и прямой Edge DHT). |
| `npm.cmd run tauri -- build --bundles nsis -- --locked --offline` (на `ff00cf4` / `3490c5d`) | PASS. NSIS `Frost_1.0.1_x64-setup.exe` — 6 107 964 байта (≤ 30 МБ, Q04), SHA-256 `2F6B8712AE09C0FDF6F80A6FB8C2536006563BF8BF1660C9DBA4525173B0D6A2`; release `frost.exe` SHA-256 `3A9E600FE5E8096D4204EEEFD0B8D95B1F29CCD3E38A932E22F55EEE930A2575`. |

Ограничения: `graphify` не обновлялся (в текущей среде недоступен запуск `python`/`python3`), установка/удаление собранного NSIS-пакета в изолированной ВМ Windows 11 (Q09) для нового интерфейса не запускались (на живом ПК владельца не устанавливался, чтобы не затрагивать пользовательский профиль). Подробности в [передаче задачи](handoffs/2026-12-05-issue-6-03.md).

## Подготовка Frost 1.1.9

- База `4602a689`. [Windows CI после слияния PR №23](https://github.com/evgen8246/Frost/actions/runs/49328860889) прошёл, включая нативные сценарии WebView2 для выбора файлов, оформления, очереди и лимитов.
- На Linux для кандидата `1.1.9` прошли `npm test` (91 тест), `npm run build` и `git diff --check`.
- Сборка релизного NSIS, проверка SHA-256, установка и обновление относятся к следующему этапу приёмки кандидата.
