import { getCurrentWindow } from '@tauri-apps/api/window'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { open } from '@tauri-apps/plugin-dialog'
import { ArrowDown, ArrowUp, Inbox, Minus, Plus, Snowflake, Square, X } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { type WindowAction, runWindowAction } from './windowActions'
import { type Torrent } from './transfers'
import { TransferRow } from './TransferRow'
import { AddTorrentDialog } from './AddTorrentDialog'
import { droppedTorrent, type Details, type Preview, type TorrentSource } from './torrentPreview'
import { subscribeToTray } from './trayEvents'
import { formatBytes, queueLength } from './transfers'
import { visibleTorrents, type LibraryFilter, type LibrarySort } from './library'
import { defaultAppearance, LanguageContext, translate, type Appearance } from './locale'
import { type Settings } from './queueSettings'
import { nextPendingSource, subscribeToSources } from './pendingSources'

type SessionStats = {
  downloadBps: number
  uploadBps: number
  downloadedBytes: number
  uploadedBytes: number
  activeDownloads: number
}
import { QueueSettingsDialog } from './QueueSettingsDialog'

export function App() {
  const [appearance, setAppearance] = useState<Appearance>(defaultAppearance)
  const language = appearance.language
  const t = (text: string) => translate(language, text)
  const [error, setError] = useState('')
  const [libraryError, setLibraryError] = useState(false)
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState<{ source: TorrentSource; preview: Preview } | null>(null)
  const [details, setDetails] = useState<Details | null>(null)
  const [showMagnet, setShowMagnet] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [magnet, setMagnet] = useState('')
  const [dragging, setDragging] = useState(false)
  const [pendingSources, setPendingSources] = useState<string[]>([])
  const opening = useRef(false)
  const [{ torrents, stats }, setSnapshot] = useState<{ torrents: Torrent[]; stats: SessionStats | null }>({
    torrents: [], stats: null,
  })
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<LibraryFilter>('all')
  const [sort, setSort] = useState<LibrarySort>('queue')
  const [ascending, setAscending] = useState(false)
  const visible = visibleTorrents(torrents, search, filter, sort, ascending)
  const queueCount = queueLength(torrents)

  useEffect(() => subscribeToSources(batch => setPendingSources(current => [...current, ...batch]), setError), [])

  // A row's native confirmation dialog can close independently of App state.
  useEffect(() => {
    const source = nextPendingSource(pendingSources, error)
    if (!source || opening.current || adding || draft || showSettings || document.querySelector('dialog[open]')) return
    setPendingSources(current => current.slice(1))
    void prepareSource(async () => source)
  })

  useEffect(() => {
    let active = true
    void invoke<Settings>('get_settings').then(({ language, opacity }) => {
      if (active) setAppearance({ language, opacity })
    }).catch(() => {
      if (active) setError('Не удалось загрузить настройки.')
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.style.setProperty('--frost-opacity', String(appearance.opacity))
  }, [language, appearance.opacity])

  useEffect(() => {
    let active = true
    const subscription = listen<{ torrents: Torrent[]; stats: SessionStats }>('frost://snapshot', ({ payload }) => {
      if (active) setSnapshot(payload)
    }).catch(() => {
      if (active) setLibraryError(true)
    })
    return () => {
      active = false
      void subscription.then(unlisten => unlisten?.())
    }
  }, [])

  async function prepareSource(pick: () => Promise<TorrentSource | null>) {
    if (opening.current || draft || details || document.querySelector('dialog[open]')) return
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

  async function showTorrentDetails(id: string) {
    if (opening.current || draft || details || document.querySelector('dialog[open]')) return
    opening.current = true
    setAdding(true)
    setError('')
    try {
      const result = await invoke<Details>('get_torrent_details', { id })
      if (!document.querySelector('dialog[open]')) setDetails(result)
    } catch (cause) {
      setError(typeof cause === 'string' ? cause : 'Не удалось открыть подробности торрента.')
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
    <LanguageContext.Provider value={language}><div className="shell">
      <header className="titlebar" data-tauri-drag-region>
        <span className="brand" data-tauri-drag-region>
          <Snowflake size={17} aria-hidden="true" /> Frost
        </span>
        <div className="controls">
          <button type="button" aria-label={t('Свернуть')} onClick={() => void control('minimize')}>
            <Minus size={14} aria-hidden="true" />
          </button>
          <button type="button" aria-label={t('Развернуть или восстановить')} onClick={() => void control('toggleMaximize')}>
            <Square size={12} aria-hidden="true" />
          </button>
          <button className="close" type="button" aria-label={t('Закрыть')} onClick={() => void control('hide')}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      </header>
      <main>
        <div className="library-heading">
          <h1>{t('Все торренты')}</h1>
          <div className="source-actions">
            <button id="queue-settings" className="secondary" type="button" disabled={adding}
              onClick={() => setShowSettings(true)}>{t('Настройки')}</button>
            <button className="secondary" type="button" aria-label={t('Добавить magnet')} aria-expanded={showMagnet}
              disabled={adding} onClick={() => setShowMagnet(open => !open)}>Magnet</button>
            <button className="add" type="button" disabled={adding} onClick={() => void chooseTorrent()}>
              <Plus size={16} aria-hidden="true" /> {t('Добавить')}
            </button>
          </div>
        </div>
        {showMagnet && <form className="magnet-form" onSubmit={event => {
          event.preventDefault()
          const value = magnet.trim()
          if (value) void prepareSource(async () => ({ kind: 'magnet', value }))
        }}>
          <label htmlFor="magnet-source">{t('Magnet-ссылка')}</label>
          <input id="magnet-source" value={magnet} placeholder="magnet:?xt=urn:btih:…" disabled={adding}
            onChange={event => setMagnet(event.currentTarget.value)} />
          <button className="secondary" type="submit" aria-label={t('Открыть magnet')} disabled={adding || !magnet.trim()}>
            {t(adding ? 'Открываю…' : 'Открыть')}
          </button>
        </form>}
        <div className="library-tools">
          <input id="library-search" type="search" aria-label={t('Поиск по названию')} placeholder={t('Поиск по названию')}
            value={search} onChange={event => setSearch(event.currentTarget.value)} />
          <select id="library-filter" aria-label={t('Фильтр по состоянию')} value={filter}
            onChange={event => setFilter(event.currentTarget.value as LibraryFilter)}>
            <option value="all">{t('Все состояния')}</option>
            <option value="downloading">{t('Загрузки')}</option>
            <option value="seeding">{t('Раздачи')}</option>
            <option value="completed">{t('Готовые')}</option>
            <option value="paused">{t('Пауза')}</option>
            <option value="queued">{t('В очереди')}</option>
            <option value="checking">{t('Проверка файлов')}</option>
            <option value="error">{t('Ошибки')}</option>
          </select>
          <select id="library-sort" aria-label={t('Сортировка')} value={sort}
            onChange={event => setSort(event.currentTarget.value as LibrarySort)}>
            <option value="queue">{t('По очереди')}</option>
            <option value="downloadBps">{t('По скорости загрузки')}</option>
            <option value="uploadBps">{t('По скорости отдачи')}</option>
            <option value="totalBytes">{t('По размеру')}</option>
            <option value="progress">{t('По прогрессу')}</option>
          </select>
          {sort !== 'queue' && <button id="library-sort-direction" type="button" className="secondary"
            title={t(ascending ? 'Сортировать по убыванию' : 'Сортировать по возрастанию')}
            aria-label={t(ascending ? 'Сортировать по убыванию' : 'Сортировать по возрастанию')}
            onClick={() => setAscending(value => !value)}>
            {ascending ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
          </button>}
        </div>
        <section className={visible.length ? 'library populated' : 'library'} aria-label={t('Библиотека')}>
          {visible.length ? (
            <ul className="transfers">
              {visible.map(torrent => <TransferRow key={torrent.id} torrent={torrent} queueLength={queueCount} onError={setError} onDetails={showTorrentDetails} openingDialog={adding} />)}
            </ul>
          ) : (
            <div className="empty">
              <div className="empty-icon"><Inbox size={26} aria-hidden="true" /></div>
              <h2>{t(torrents.length ? 'Совпадений нет' : 'Библиотека пуста')}</h2>
              {torrents.length > 0 && <button type="button" className="secondary" onClick={() => {
                setSearch('')
                setFilter('all')
              }}>{t('Сбросить поиск и фильтр')}</button>}
            </div>
          )}
        </section>
        {stats && <div className="transfer-stats" aria-label={t('Общая статистика')}>
          <span>{t('Активные загрузки')}: {stats.activeDownloads}</span>
          <span>{t('Скорость загрузки')}: {formatBytes(stats.downloadBps, language)}/{t('с')} · {formatBytes(stats.downloadedBytes, language)}</span>
          <span>{t('Скорость отдачи')}: {formatBytes(stats.uploadBps, language)}/{t('с')} · {formatBytes(stats.uploadedBytes, language)}</span>
        </div>}
        {libraryError && <p role="alert" className="error">{t('Не удалось обновить библиотеку.')}</p>}
        {error && <p role="alert" className="error">{t(error)}{' '}
          <button className="secondary" type="button" onClick={() => setError('')}>{t('Понятно')}</button>
        </p>}
      </main>
      {details && <AddTorrentDialog key={details.torrent.id} details={details} onClose={() => setDetails(null)} />}
      {draft && <AddTorrentDialog {...draft} onClose={() => setDraft(null)} />}
      {showSettings && <QueueSettingsDialog onAppearance={setAppearance} onClose={() => setShowSettings(false)} />}
      {dragging && !draft && !showSettings && <div className="drop-overlay">{t('Отпустите файл .torrent')}</div>}
    </div></LanguageContext.Provider>
  )
}
