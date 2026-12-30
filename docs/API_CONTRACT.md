# Контракт Tauri IPC v1

Команды используют имена в snake_case, аргументы и поля JSON — camelCase. Идентификатор торрента — infohash в шестнадцатеричном представлении. Все размеры передаются в байтах, скорости — в байтах в секунду. Для величин, которые движок ещё не определил, используются описанные ниже значения null.

```ts
type Status = "queued" | "checking" | "downloading" | "seeding" | "paused" | "error"
type Torrent = {
  id: string
  name: string
  status: Status
  totalBytes: number
  downloadedBytes: number
  uploadedBytes: number
  downloadBps: number
  uploadBps: number
  peers: number | null // null when the engine has no live peer statistics
  seeds: number | null
  etaSeconds: number | null
  ratio: number | null
  queuePosition: number | null // Индекс с нуля для move_torrent. В очереди checking, downloading, queued и paused при downloadedBytes < totalBytes. Вне очереди null.
  error: string | null
}
type TorrentFile = { index: number; path: string; sizeBytes: number; downloadedBytes?: number; selected: boolean }
type Preview = { id: string; name: string; files: TorrentFile[] }
type Details = { torrent: Torrent; files: TorrentFile[]; downloadDir: string }
type Settings = {
  downloadDir: string
  language: "ru" | "en"
  opacity: number
  theme?: "dark" | "light"
  autostart: boolean
  notifications: boolean
  autoUpdate: boolean
  maxActiveDownloads: number
  downloadLimitBps: number
  uploadLimitBps: number
}
type Stats = {
  downloadBps: number
  uploadBps: number
  downloadedBytes: number
  uploadedBytes: number
  activeDownloads: number
}
```

## Команды

| Команда | Аргументы | Результат |
| --- | --- | --- |
| initial_snapshot | — | { torrents: Torrent[], stats: Stats } либо null |
| prewarm_tray | entryMs?, readyMs? | void |
| inspect_torrent | source | Preview |
| add_torrent | path, downloadDir, selectedFiles, expectedId? | Torrent |
| add_magnet | magnet, downloadDir, selectedFiles, expectedId? | Torrent |
| list_torrents | — | Torrent[] |
| get_torrent_details | id | Details |
| pause_torrent, resume_torrent, recheck_torrent | id | void |
| set_torrents_paused | ids (string[]), pause (boolean) | void. Пустой список ничего не меняет. Неверный формат ID отклоняет запрос целиком. При исчезновении части раздач применяются оставшиеся изменения и возвращается ошибка. |
| remove_torrent | id, deleteFiles | void |
| set_file_priority | id, selectedFiles | void |
| move_torrent | id, direction (`up` или `down`) либо id, position | void |
| set_speed_limits | downloadLimitBps, uploadLimitBps | void |
| set_theme | theme | void |
| get_settings | — | Settings |
| save_settings | settings | void |
| get_session_stats | — | Stats |
| open_download_folder | id | void |
| take_pending_sources | — | string[] |
| tray_menu_action | action (`open`, `add`, `pause`, `resume`, `settings`, `quit`) | void |
| shutdown | — | void |
| check_for_updates | `progress: Channel<number>` | Версия проверенного обновления или `null`. Канал передаёт процент от 0 до 100. Событие 100 отправляется после проверки подписи. Для показа 100% и доступа к установке интерфейс дожидается версии из результата команды. |
| install_update | — | `void`. Запрашивает завершение работы Frost, установку подготовленного обновления и перезапуск. |

Параметр source принимает локальный путь к .torrent или Magnet URI. Параметр selectedFiles при добавлении принимает null для всех файлов либо массив индексов из Preview. Команда set_file_priority заменяет набор выбранных индексов. Во время проверки файлов изменение выбора отклоняется. get_torrent_details возвращает фактический каталог торрента в downloadDir. open_download_folder открывает этот каталог в Проводнике Windows. Параметр position задаёт индекс с нуля. При передаче direction сервер вычисляет соседнюю позицию по актуальной очереди. Если торрент уже на границе, команда оставляет порядок прежним. Значение opacity лежит в пределах 0–1, нулевой предел скорости снимает ограничение. Перед вызовом remove_torrent с deleteFiles=true интерфейс запрашивает явное подтверждение удаления содержимого. Frost сначала сохраняет удаление записи из сессии, затем удаляет файлы. При сбое сохранения записи торрент и файлы доступны для повторной попытки.

При добавлении торрента пустой массив selectedFiles отклоняется. В set_file_priority пустой массив приостанавливает все файлы. Индексы за пределами Preview отклоняются. Служебные файлы заполнения пропускаются в Preview, поэтому индексы могут идти с пропусками. Если expectedId передан, команда add_torrent сверяет его с infohash повторно открытого источника. Параметр downloadDir указывает существующую папку, внутри которой Frost создаёт подкаталог торрента.

Команда add_magnet также проверяет expectedId. Для magnet нужен идентификатор BitTorrent v1. Пиры для получения метаданных ищутся через DHT и указанные трекеры HTTP, HTTPS или UDP. Если DHT недоступна, для magnet нужен поддерживаемый трекер. При добавлении публичной раздачи Frost передаёт движку адреса пиров, найденные при получении метаданных. После получения метаданных движок также использует PEX с совместимыми пирами публичных торрентов. Интерфейс запрашивает согласие перед вызовом inspect_torrent для magnet, включая ссылки, открытые через Windows. После согласия предпросмотр ждёт метаданные до 60 секунд с учётом ожидания свободного места для запроса. Выбор файлов задаёт selectedFiles из Preview.

Ошибка команды отклоняет Promise, вызывающая сторона сохраняет введённые данные и выводит сообщение.

`get_settings` сообщает, зарегистрирован ли запуск текущего Frost в фоне при входе пользователя в Windows, и возвращает сохранённую тему (`"dark"` по умолчанию для профилей без поля `theme`). `save_settings` применяет эту настройку и сохраняет предпочтение о показе системных уведомлений после завершения фоновой загрузки. `set_theme` сохраняет тему (`"dark"` или `"light"`) в настройках профиля без изменения автозапуска. Ошибка доступа к настройке автозапуска возвращается вызывающей стороне.

## События

| Имя | Окно | Полезная нагрузка | Поведение подписчика |
| --- | --- | --- | --- |
| frost://snapshot | main | { torrents: Torrent[], stats: Stats } | Заменить текущий снимок библиотеки и суммарной статистики |
| frost://action | main | "add" либо "settings" | Открыть соответствующий диалог после вызова из трея |
| frost://error | main | Строка | Показать ошибку фоновой операции, команды трея или изменения выбора файлов |
| frost://sources-changed | main | Без данных | Извлечь накопленные источники через take_pending_sources |
| frost://tray-sync | tray | { language, theme, opacity } | Синхронизировать язык, тему и прозрачность всплывающего меню трея |

При монтировании окно подписывается на события, затем вызывает take_pending_sources даже при отсутствии уведомления. Это позволяет принять аргументы холодного запуска. Извлечение очереди атомарно передаёт накопленные источники одному обработчику. Пользователь проверяет каталог и выбор файлов обычным способом.
