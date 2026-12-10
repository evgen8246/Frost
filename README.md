# Frost

**Frost** — чистый, лёгкий и быстрый BitTorrent-клиент для **Windows 10/11 x64**.

- **Без рекламы — навсегда.** В Frost нет рекламных баннеров, сторонних предложений в установщике, телеметрии и скрытых фоновых сервисов — и реклама в нём никогда не появится.
- **Малый вес и низкая нагрузка на процессор.** Клиент написан на **Rust**, **Tauri 2**, **librqbit** и **SQLite**, а для интерфейса использует системный WebView2 вместо отдельного встроенного Chromium. Установочный пакет NSIS весит всего **6,27 MiB**, быстро запускается и бережно расходует CPU и память даже при большом количестве активных раздач.
- **Лаконичный интерфейс в стиле Liquid Glass.** Тёмная и светлая темы, режим **«Frosted Glass»** (с настройкой прозрачности, зернистости, оттенков и акцентов прямо в приложении), 4 акцентные палитры, компактный режим, зимняя анимация снега и стеклянное меню трея.

---

## Интерфейс в разных темах

### Тёмная тема
![Frost — Тёмная тема](docs/screenshots/frost-dark.png)

### Режим «Frosted Glass» (тёмная тема)
![Frost — Матовое стекло (тёмная тема)](docs/screenshots/frost-glass-dark.png)

### Светлая тема (матовое стекло)
![Frost — Светлая тема](docs/screenshots/frost-light.png)

---

## Возможности

- **Работа с `.torrent` и `magnet:`:** добавление через диалог, буфер обмена или перетаскивание `.torrent`-файла в окно, предпросмотр содержимого до старта загрузки.
- **Поиск пиров без ограничений:** поддержка HTTP/HTTPS/UDP-трекеров, trackerless **DHT** и **PEX** для magnet-ссылок BitTorrent v1.
- **Контроль каждого файла:** выбор файлов и папки назначения, **пофайловые прогресс-бары** в инспекторе, отображение скачанного объёма/процентов и **кнопка паузы/возобновления для каждого файла**.
- **Очередь, скорости и статистика:** настройка числа одновременных загрузок, перемещение по очереди, раздельные ограничения скорости приёма и отдачи, живые спарклайны скорости (за 60 с и за 40 с), сиды/пиры, ETA и рейтинг.
- **Темы и кастомизация:** тёмная и светлая темы, режим «Frosted Glass» с редактором параметров прямо в настройках, метки с отменой удаления (Undo), скрытие ненужных блоков боковой панели, русский и английский языки.
- **Надёжность и фоновая работа:** автоматическое восстановление библиотеки, скачанных частей и состояния паузы после перезапуска; перепроверка целостности по SHA-256; продолжение загрузок при сворачивании в трей, управление из меню трея, уведомления и автозапуск Windows.
- **Безопасное хранение данных:** изоляция каталогов по `infohash`, защита от выхода за пределы папки загрузки и безопасное удаление с подтверждением.

---

## Скачать Frost 1.1.5

Актуальная версия для **Windows 10/11 x64**:
- [Установщик NSIS (`Frost_1.1.5_x64-setup.exe`, 6,27 MiB)](https://github.com/evgen8246/Frost/releases/download/v1.1.5/Frost_1.1.5_x64-setup.exe)
- [Контрольная сумма SHA-256](https://github.com/evgen8246/Frost/releases/download/v1.1.5/Frost_1.1.5_x64-setup.exe.sha256)
- [Страница релиза `v1.1.5`](https://github.com/evgen8246/Frost/releases/tag/v1.1.5) · [История изменений](CHANGELOG.md)

---

## Сборка из исходников

Понадобятся Node.js 22 или новее с `npm`, Rust stable (`x86_64-pc-windows-msvc`), Visual Studio Build Tools с компонентом «Разработка классических приложений на C++», Windows SDK и Microsoft Edge WebView2 Runtime.

```powershell
npm ci
npm run tauri dev
```

Сборка приложения со встроенным интерфейсом:

```powershell
npm run build
cargo build --locked --features custom-protocol --manifest-path src-tauri/Cargo.toml
```

По умолчанию исполняемый файл появится в `src-tauri/target/debug/frost.exe` (или в каталоге `debug` внутри `CARGO_TARGET_DIR`).

Сборка NSIS-установщика:

```powershell
npm run tauri -- build --bundles nsis -- --locked
```

По умолчанию установщик сохраняется в `src-tauri/target/release/bundle/nsis/`.

---

## Выпуск подписанного установщика

Workflow [Prepare signed Windows release](.github/workflows/release.yml) запускается по тегу
`vMAJOR.MINOR.PATCH` на коммите из `main`. Версия тега должна совпадать с версиями в
`package.json`, `src-tauri/Cargo.toml` и `src-tauri/tauri.conf.json`. Workflow собирает NSIS,
запускает Windows CI со сценариями WebView2 и после их успеха подписывает установщик через
Azure Artifact Signing. Workflow проверяет издателя и метку времени.
Затем GitHub аттестует подписанный файл. После проверки аттестации и привязки тега к собранному
коммиту workflow создаёт черновик
GitHub Release с установщиком и SHA-256. Владелец публикует черновик после приёмки.

Перед первым запуском настройте в GitHub правила для тегов `v*` и два окружения
`release-signing` и `release-publish`. Ограничьте оба окружения релизными тегами и включите
обязательное одобрение. Для `release-signing` настройте Azure OIDC с субъектом
`repo:evgen8246/Frost:environment:release-signing` и ролью подписанта на уровне нужного
профиля сертификата. В переменных этого окружения задайте `AZURE_CLIENT_ID`,
`AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_SIGNING_ENDPOINT`, `AZURE_SIGNING_ACCOUNT`,
`AZURE_CERTIFICATE_PROFILE` и `RELEASE_SIGNER_SUBJECT`. Последняя переменная содержит точное
значение `SignerCertificate.Subject` ожидаемого Authenticode-сертификата.

Проверка происхождения скачанного установщика в GitHub CLI:

```powershell
gh attestation verify <путь-к-установщику.exe> --repo evgen8246/Frost --signer-workflow evgen8246/Frost/.github/workflows/release.yml --source-ref refs/tags/<тег>
```

Подпись относится к установщику NSIS. Для вложенного `frost.exe` нужна отдельная подпись
до упаковки.

## Проверки

```powershell
npm test
node --test tests/integration/swarm.test.mjs tests/integration/webdriver.test.mjs
npm run build
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

Для сквозной проверки нативного окна запустите `tauri-driver --native-driver <путь-к-msedgedriver.exe>` и в отдельной консоли выполните `node tests/integration/window.smoke.mjs <путь-к-frost.exe>` (версия `msedgedriver` должна совпадать с установленным WebView2). Для проверки загрузки и восстановления задайте `FROST_PROFILE_DIR` равным абсолютному пути к новому временному каталогу и передайте его вторым аргументом в `window.smoke.mjs`.

[Спецификация](docs/SPEC.md) · [Дизайн-система](docs/DESIGN_SYSTEM.md) · [План итераций](docs/ROADMAP.md) · [Архитектура](docs/ARCHITECTURE.md) · [Контракт IPC](docs/API_CONTRACT.md) · [Критерии приёмки](docs/ACCEPTANCE_CRITERIA.md) · [Результаты проверки](docs/QA_REPORT.md)

---

## Совместная разработка

Начните с [AGENTS.md](AGENTS.md), [контекста проекта](docs/PROJECT_CONTEXT.md) и [текущего состояния](docs/STATE.md). Выберите [Issue](https://github.com/evgen8246/Frost/issues), проверьте рабочую ветку и прочтите последнюю [передачу](docs/handoffs/README.md). [История выпусков](CHANGELOG.md) · [Известные проблемы](docs/KNOWN_ISSUES.md)
