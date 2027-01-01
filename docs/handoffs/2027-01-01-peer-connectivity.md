# Подключения к пирам · 1 января 2027

Codex, локальная ветка `codex/peer-connectivity`, база `4f5c8ce`, код `19a1b17`. Запись завершена. Публикация и Issue в GitHub ожидают разрешения.

В `src-tauri/src/transfer/session.rs` включены TCP + µTP, IPv4/IPv6 с запасным IPv4 и дополнительные начальные узлы DHT. При запуске с `FROST_UPNP=1` движок запрашивает TCP-порт у маршрутизатора. При `FROST_PEER_DIAGNOSTICS=1` файл `peer-diagnostics.json` в профиле сессии обновляется раз в пять секунд. Для каждого пира сохраняются транспорт, семейство адресов, счётчики и последняя категория ошибки без адресов и URL.

В `src-tauri/vendor/librqbit/src` исправлены сигнал перехода к µTP, отбор PEX и нормализация адресов. Окно запросов учитывает скорость поступления блоков и предел reqq. Повторные соединения используют удвоение базовой задержки до 300 секунд плюс случайная добавка. Проверка IPv6 выявила потерю scope ID при пересоздании адреса. Теперь преобразуются только IPv4-mapped адреса. Повторное ревью прошло.

Linux x64, Rust 1.101.0. В каталоге движка после локального разрешения зависимостей со своим Cargo.lock выполнено
`E2E_NUM_SERVERS=2 E2E_TIMEOUT=80 cargo test --offline --locked --lib --no-default-features --features default-tls --config 'patch.crates-io.librqbit-core.path="../librqbit-core"' -- tests::e2e::test_e2e_download network_tests retry_delay_is_bounded mse_fallback_tests --test-threads=1`.
Прошли 9/9. Отдельная программа с функциями запуска сессии проверила входящий TCP на обоих семействах и запись пустого снимка. QA выполнил `node --test tests/integration/swarm.test.mjs`, прошли 6/6.

Следующий этап на Windows с основным Cargo.lock — собрать приложение, проверить сценарии DHT и PEX, TCP при занятом UDP, UPnP на маршрутизаторе и сравнить скорость при одинаковом наборе сидов. На исходной раздаче замеров нет.
