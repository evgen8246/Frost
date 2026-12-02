import { getCurrentWindow } from '@tauri-apps/api/window'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { invoke } from '@tauri-apps/api/core'
import { open } from '@tauri-apps/plugin-dialog'
import { ArrowDown, ArrowUp, Inbox, Minus, Plus, Snowflake, Square, X } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { type WindowAction, runWindowAction } from './windowActions'
import { type Torrent } from './transfers'
import { TransferRow } from './TransferRow'
import { AddTorrentDialog } from './AddTorrentDialog'
import { droppedTorrent, type Preview, type TorrentSource } from './torrentPreview'
import { subscribeToTray } from './trayEvents'
import { formatBytes, queueLength } from './transfers'
import { visibleTorrents, type LibraryFilter, type LibrarySort } from './library'

type SessionStats = {
  downloadBps: number
  uploadBps: number
  downloadedBytes: number
  uploadedBytes: number
  activeDownloads: number
}
import { QueueSettingsDialog } from './QueueSettingsDialog'

export function App() {
  const [error, setError] = useState('')
  const [libraryError, setLibraryError] = useState(false)
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState<{ source: TorrentSource; preview: Preview } | null>(null)
  const [showMagnet, setShowMagnet] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [magnet, setMagnet] = useState('')
  const [dragging, setDragging] = useState(false)
  const opening = useRef(false)
  const [torrents, setTorrents] = useState<Torrent[]>([])
  const [stats, setStats] = useState<SessionStats | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<LibraryFilter>('all')
  const [sort, setSort] = useState<LibrarySort>('queue')
  const [ascending, setAscending] = useState(false)
  const visible = visibleTorrents(torrents, search, filter, sort, ascending)
  const queueCount = queueLength(torrents)

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    async function refresh() {
      try {
        const [next, totals] = await Promise.all([
          invoke<Torrent[]>('list_torrents'),
          invoke<SessionStats>('get_session_stats'),
        ])
        if (active) {
          setTorrents(next)
          setStats(totals)
          setLibraryError(false)
        }
      } catch {
        if (active) setLibraryError(true)
      } finally {
        if (active) timer = setTimeout(refresh, 600)
      }
    }
    void refresh()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [])

  async function prepareSource(pick: () => Promise<TorrentSource | null>) {
    if (opening.current || draft) return
    opening.current = true
    setAdding(true)
    setError('')
    try {
      const source = await pick()
      if (source) {
        const preview = await invoke<Preview>('inspect_torrent', { source: source.value })
        setDraft({ source, preview })
      }
    } catch (cause) {
      setError(typeof cause === 'string' ? cause : 'Не удалось добавить торрент.')
    } finally {
      opening.current = false
      setAdding(false)
    }
  }

  function chooseTorrent() {
    return prepareSource(async () => {
      const path = await open({ multiple: false, filters: [{ name: 'BitTorrent', extensions: ['torrent'] }] })
      return path ? { kind: 'file', value: path } : null
    })
  }

  const onTrayAdd = useEffectEvent(() => {
    if (!document.querySelector('dialog[open]')) void chooseTorrent()
  })
  const onTraySettings = useEffectEvent(() => {
    if (!opening.current && !document.querySelector('dialog[open]')) setShowSettings(true)
  })
  useEffect(() => subscribeToTray(onTrayAdd, onTraySettings, setError), [])

  const onDrop = useEffectEvent((paths: string[]) => {
    if (opening.current || document.querySelector('dialog[open]')) return
    const file = droppedTorrent(paths)
    if (file) void prepareSource(async () => ({ kind: 'file', value: file }))
    else setError('Перетащите файл .torrent.')
  })

  useEffect(() => {
    let active = true
    let stopListening: (() => void) | undefined
    void getCurrentWebview().onDragDropEvent(({ payload }) => {
      if (!active) return
      if (payload.type === 'enter') setDragging(Boolean(droppedTorrent(payload.paths)))
      if (payload.type === 'leave' || payload.type === 'drop') setDragging(false)
      if (payload.type === 'drop') onDrop(payload.paths)
    }).then(unlisten => {
      if (active) stopListening = unlisten
      else unlisten()
    }).catch(() => {
      if (active) setError('Перетаскивание файлов недоступно.')
    })
    return () => {
      active = false
      stopListening?.()
    }
  }, [])

  async function control(action: WindowAction) {
    setError('')
    const message = await runWindowAction(getCurrentWindow(), action)
    if (message) setError(message)
  }

  return (
    <div className="shell">
      <header className="titlebar" data-tauri-drag-region>
        <span className="brand" data-tauri-drag-region>
          <Snowflake size={17} aria-hidden="true" /> Frost
        </span>
        <div className="controls">
          <button type="button" aria-label="Свернуть" onClick={() => void control('minimize')}>
            <Minus size={14} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Развернуть или восстановить" onClick={() => void control('toggleMaximize')}>
            <Square size={12} aria-hidden="true" />
          </button>
          <button className="close" type="button" aria-label="Закрыть" onClick={() => void control('hide')}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      </header>
      <main>
        <div className="library-heading">
          <h1>Все торренты</h1>
          <div className="source-actions">
            <button id="queue-settings" className="secondary" type="button" disabled={adding}
              onClick={() => setShowSettings(true)}>Очередь и скорость</button>
            <button className="secondary" type="button" aria-label="Добавить magnet" aria-expanded={showMagnet}
              disabled={adding} onClick={() => setShowMagnet(open => !open)}>Magnet</button>
            <button className="add" type="button" disabled={adding} onClick={() => void chooseTorrent()}>
              <Plus size={16} aria-hidden="true" /> Добавить
            </button>
          </div>
        </div>
        {showMagnet && <form className="magnet-form" onSubmit={event => {
          event.preventDefault()
          const value = magnet.trim()
          if (value) void prepareSource(async () => ({ kind: 'magnet', value }))
        }}>
          <label htmlFor="magnet-source">Magnet-ссылка</label>
          <input id="magnet-source" value={magnet} placeholder="magnet:?xt=urn:btih:…" disabled={adding}
            onChange={event => setMagnet(event.currentTarget.value)} />
          <button className="secondary" type="submit" aria-label="Открыть magnet" disabled={adding || !magnet.trim()}>
            {adding ? 'Открываю…' : 'Открыть'}
          </button>
        </form>}
        <div className="library-tools">
          <input id="library-search" type="search" aria-label="Поиск по названию" placeholder="Поиск по названию"
            value={search} onChange={event => setSearch(event.currentTarget.value)} />
          <select id="library-filter" aria-label="Фильтр по состоянию" value={filter}
            onChange={event => setFilter(event.currentTarget.value as LibraryFilter)}>
            <option value="all">Все состояния</option>
            <option value="downloading">Загрузки</option>
            <option value="seeding">Раздачи</option>
            <option value="completed">Готовые</option>
            <option value="paused">Пауза</option>
            <option value="queued">В очереди</option>
            <option value="checking">Проверка файлов</option>
            <option value="error">Ошибки</option>
          </select>
          <select id="library-sort" aria-label="Сортировка" value={sort}
            onChange={event => setSort(event.currentTarget.value as LibrarySort)}>
            <option value="queue">По очереди</option>
            <option value="downloadBps">По скорости загрузки</option>
            <option value="uploadBps">По скорости отдачи</option>
            <option value="totalBytes">По размеру</option>
            <option value="progress">По прогрессу</option>
          </select>
          {sort !== 'queue' && <button id="library-sort-direction" type="button" className="secondary"
            title={ascending ? 'Сортировать по убыванию' : 'Сортировать по возрастанию'}
            aria-label={ascending ? 'Сортировать по убыванию' : 'Сортировать по возрастанию'}
            onClick={() => setAscending(value => !value)}>
            {ascending ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
          </button>}
        </div>
        <section className={visible.length ? 'library populated' : 'library'} aria-label="Библиотека">
          {visible.length ? (
            <ul className="transfers">
              {visible.map(torrent => <TransferRow key={torrent.id} torrent={torrent} queueLength={queueCount} onError={setError} />)}
            </ul>
          ) : (
            <div className="empty">
              <div className="empty-icon"><Inbox size={26} aria-hidden="true" /></div>
              <h2>{torrents.length ? 'Совпадений нет' : 'Библиотека пуста'}</h2>
              {torrents.length > 0 && <button type="button" className="secondary" onClick={() => {
                setSearch('')
                setFilter('all')
              }}>Сбросить поиск и фильтр</button>}
            </div>
          )}
        </section>
        {stats && <div className="transfer-stats" aria-label="Общая статистика">
          <span>Активные загрузки: {stats.activeDownloads}</span>
          <span>Загрузка: {formatBytes(stats.downloadBps)}/с · {formatBytes(stats.downloadedBytes)}</span>
          <span>Отдача: {formatBytes(stats.uploadBps)}/с · {formatBytes(stats.uploadedBytes)}</span>
        </div>}
        {libraryError && <p role="alert" className="error">Не удалось обновить библиотеку.</p>}
        {error && <p role="alert" className="error">{error}</p>}
      </main>
      {draft && <AddTorrentDialog {...draft} onClose={() => setDraft(null)} />}
      {showSettings && <QueueSettingsDialog onClose={() => setShowSettings(false)} />}
      {dragging && !draft && !showSettings && <div className="drop-overlay">Отпустите файл .torrent</div>}
    </div>
  )
}
