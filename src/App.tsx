import { getCurrentWindow } from '@tauri-apps/api/window'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { open } from '@tauri-apps/plugin-dialog'
import { ArrowDown, ArrowUp, Check, CircleAlert, Clock, Inbox, Layers, Magnet, Minus, Moon, MountainSnow, Pause, Plus, Search, Settings as SettingsIcon, ShieldCheck, Square, Sun, X } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { type WindowAction, runWindowAction } from './windowActions'
import { type Torrent } from './transfers'
import { TransferRow } from './TransferRow'
import { TransferInspector } from './TransferInspector'
import { AddTorrentDialog } from './AddTorrentDialog'
import { droppedTorrent, type Details, type Preview, type TorrentSource } from './torrentPreview'
import { subscribeToTray } from './trayEvents'
import { formatBytes, queueLength } from './transfers'
import { libraryCounts, selectedTorrent, visibleTorrents, type LibraryFilter, type LibrarySort } from './library'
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

const filters = [
  ['all', 'Все состояния', Layers],
  ['downloading', 'Загрузки', ArrowDown],
  ['seeding', 'Раздачи', ArrowUp],
  ['completed', 'Готовые', Check],
  ['paused', 'Пауза', Pause],
  ['queued', 'В очереди', Clock],
  ['checking', 'Проверка файлов', ShieldCheck],
  ['error', 'Ошибки', CircleAlert],
] as const

type Theme = 'light' | 'dark'
const themeKey = 'frost-theme'

function initialTheme(): Theme {
  try {
    if (localStorage.getItem(themeKey) === 'light') return 'light'
  } catch {
    // The window can still use the default theme if storage is unavailable.
  }
  return 'dark'
}

export function App() {
  const [appearance, setAppearance] = useState<Appearance>(defaultAppearance)
  const [theme, setTheme] = useState(initialTheme)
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
  const themeTouched = useRef(false)
  const [{ torrents, stats }, setSnapshot] = useState<{ torrents: Torrent[]; stats: SessionStats | null }>({
    torrents: [], stats: null,
  })
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<LibraryFilter>('all')
  const [sort, setSort] = useState<LibrarySort>('queue')
  const [ascending, setAscending] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [inspectorActions, setInspectorActions] = useState<HTMLDivElement | null>(null)
  const visible = visibleTorrents(torrents, search, filter, sort, ascending)
  const selected = selectedTorrent(visible, selectedId)
  const counts = libraryCounts(torrents)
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
    void invoke<Settings>('get_settings').then(({ language, opacity, theme }) => {
      if (!active) return
      setAppearance({ language, opacity })
      if (!themeTouched.current && (theme === 'light' || theme === 'dark')) setTheme(theme)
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
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(themeKey, theme)
    } catch {
      // A theme change still applies to the open window.
    }
  }, [theme])

  useEffect(() => {
    let active = true
    const subscription = listen<{ torrents: Torrent[]; stats: SessionStats }>('frost://snapshot', ({ payload }) => {
      if (active) {
        setSnapshot(payload)
        const firstId = payload.torrents[0]?.id
        if (firstId) setSelectedId(current => current ?? firstId)
      }
    }).catch(() => {
      if (active) setLibraryError(true)
    })
    return () => {
      active = false
      void subscription.then(unlisten => unlisten?.())
    }
  }, [])

  function selectTheme(next: Theme) {
    themeTouched.current = true
    setTheme(next)
    void invoke('set_theme', { theme: next }).catch(() => {
      setError('Не удалось сохранить тему оформления.')
    })
  }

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
          <MountainSnow size={17} aria-hidden="true" /> Frost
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
      <div className="workspace">
        <aside className="sidebar" aria-label={t('Библиотека')}>
          <h2>{t('Библиотека')}</h2>
          <nav id="library-filter" className="library-filters" aria-label={t('Фильтр по состоянию')}>
            {filters.map(([value, label, Icon]) => (
              <button key={value} type="button" data-filter={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
                <Icon size={15} aria-hidden="true" />
                <span>{t(label)}</span><small>{counts[value]}</small>
              </button>
            ))}
          </nav>
          {stats && <section className="session-speeds" aria-label={t('Общая статистика')}>
            <div><span>{t('Скорость загрузки')}</span><strong>↓ {formatBytes(stats.downloadBps, language)}/{t('с')}</strong></div>
            <div><span>{t('Скорость отдачи')}</span><strong>↑ {formatBytes(stats.uploadBps, language)}/{t('с')}</strong></div>
            <small title={t('Скачано и отдано за сессию')}>
              {formatBytes(stats.downloadedBytes, language)} ↓ · {formatBytes(stats.uploadedBytes, language)} ↑
            </small>
            <small>{t('Активные загрузки')}: {stats.activeDownloads}</small>
          </section>}
        </aside>
      <main className="library-main">
        <div className="library-heading">
          <h1>{t('Все торренты')}</h1>
          <div className="source-actions">
            <button id="queue-settings" className="icon-button" type="button" disabled={adding}
              aria-label={t('Настройки')} title={t('Настройки')} onClick={() => setShowSettings(true)}>
              <SettingsIcon size={16} aria-hidden="true" />
            </button>
            <label className="search-field">
              <Search size={15} aria-hidden="true" />
              <input id="library-search" type="search" aria-label={t('Поиск по названию')} placeholder={t('Поиск по названию')}
                value={search} onChange={event => setSearch(event.currentTarget.value)} />
            </label>
            <div className="theme-toggle" role="group" aria-label={t('Тема оформления')}>
              <button type="button" aria-label={t('Светлая тема')} title={t('Светлая тема')}
                aria-pressed={theme === 'light'} onClick={() => selectTheme('light')}><Sun size={15} aria-hidden="true" /></button>
              <button type="button" aria-label={t('Тёмная тема')} title={t('Тёмная тема')}
                aria-pressed={theme === 'dark'} onClick={() => selectTheme('dark')}><Moon size={15} aria-hidden="true" /></button>
            </div>
            <button className="icon-button" type="button" aria-label={t('Добавить magnet')} title={t('Добавить magnet')}
              aria-expanded={showMagnet} disabled={adding} onClick={() => setShowMagnet(open => !open)}>
              <Magnet size={16} aria-hidden="true" />
            </button>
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
            <>
              <div className="library-columns" aria-hidden="true">
                <span>{t('Название')}</span><span>{t('Размер')}</span><span>{t('Скорость')}</span><span>{t('Осталось')}</span>
              </div>
              <ul className="transfers">
                {visible.map((torrent, index) => <TransferRow key={torrent.id} torrent={torrent} queueLength={queueCount}
                  selected={torrent.id === selected?.id} tabStop={selected ? torrent.id === selected.id : index === 0} onSelect={setSelectedId}
                  actionHost={inspectorActions} onError={setError} onDetails={showTorrentDetails} openingDialog={adding} />)}
              </ul>
            </>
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
        {libraryError && <p role="alert" className="error">{t('Не удалось обновить библиотеку.')}</p>}
        {error && <p role="alert" className="error">{t(error)}{' '}
          <button className="secondary" type="button" onClick={() => setError('')}>{t('Понятно')}</button>
        </p>}
      </main>
      <TransferInspector torrent={selected} detailsOpen={details !== null} actionHostRef={setInspectorActions} />
      </div>
      {details && <AddTorrentDialog key={details.torrent.id} details={details} onClose={() => setDetails(null)} />}
      {draft && <AddTorrentDialog {...draft} onClose={() => setDraft(null)} />}
      {showSettings && <QueueSettingsDialog onAppearance={setAppearance} onClose={() => setShowSettings(false)} />}
      {dragging && !draft && !showSettings && <div className="drop-overlay">{t('Отпустите файл .torrent')}</div>}
    </div></LanguageContext.Provider>
  )
}
