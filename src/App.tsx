import { getCurrentWindow } from '@tauri-apps/api/window'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { open } from '@tauri-apps/plugin-dialog'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock,
  Inbox,
  Layers,
  Magnet,
  Minus,
  Moon,
  MountainSnow,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Snowflake,
  Square,
  Sun,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { type WindowAction, runWindowAction } from './windowActions'
import { availableTransferToggle, formatBytes, queueLength, type Torrent } from './transfers'
import { TransferRow } from './TransferRow'
import { TransferInspector } from './TransferInspector'
import { AddTorrentDialog } from './AddTorrentDialog'
import { QueueSettingsDialog } from './QueueSettingsDialog'
import { droppedTorrent, type Details, type Preview, type TorrentSource } from './torrentPreview'
import { subscribeToTray } from './trayEvents'
import { libraryCounts, selectedTorrent, visibleTorrents, type LibraryFilter, type LibrarySort } from './library'
import { defaultAppearance, LanguageContext, translate, type Appearance } from './locale'
import { type Settings } from './queueSettings'
import { nextPendingSource, subscribeToSources } from './pendingSources'
import { Sparkline } from './Sparkline'
import { SnowCanvas } from './SnowCanvas'
import { attachLiquidGlassPointerTracking } from './liquidGlass'
import {
  ACCENTS,
  assignTorrentTag,
  createTag,
  deleteTag,
  loadUiPrefs,
  renameTag,
  restoreDeletedTag,
  saveUiPrefs,
  type UiPrefs,
} from './uiPrefs'

type SessionStats = {
  downloadBps: number
  uploadBps: number
  downloadedBytes: number
  uploadedBytes: number
  activeDownloads: number
}

interface ToastItem {
  id: number
  message: string
  actionLabel?: string
  onAction?: () => void
}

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

function appendSample(series: number[], value: number, limit: number) {
  const next = series.length >= limit ? series.slice(series.length - limit + 1) : [...series]
  next.push(value)
  return next
}

export function App() {
  const [appearance, setAppearance] = useState<Appearance>(defaultAppearance)
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const [uiPrefs, setUiPrefs] = useState<UiPrefs>(() => loadUiPrefs())
  const [settingsSnapshot, setSettingsSnapshot] = useState<Settings | null>(null)
  const language = appearance.language
  const t = useCallback((text: string) => translate(language, text), [language])
  const [error, setError] = useState('')
  const [libraryError, setLibraryError] = useState(false)
  const [adding, setAdding] = useState(false)
  const [bulkBusy, setBulkBusy] = useState(false)
  const [draft, setDraft] = useState<{ source: TorrentSource; preview: Preview } | null>(null)
  const [details, setDetails] = useState<Details | null>(null)
  const [showMagnet, setShowMagnet] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [magnet, setMagnet] = useState('')
  const [dragging, setDragging] = useState(false)
  const [pendingSources, setPendingSources] = useState<string[]>([])
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const opening = useRef(false)
  const themeTouched = useRef(false)
  const shellRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const toastCounter = useRef(1)

  const [{ torrents, stats }, setSnapshot] = useState<{ torrents: Torrent[]; stats: SessionStats | null }>({
    torrents: [],
    stats: null,
  })
  const [globalDownHistory, setGlobalDownHistory] = useState<number[]>(() => Array(30).fill(0))
  const [globalUpHistory, setGlobalUpHistory] = useState<number[]>(() => Array(30).fill(0))
  const [torrentHistories, setTorrentHistories] = useState<Record<string, { down: number[]; up: number[] }>>({})

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<LibraryFilter>('all')
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [sort, setSort] = useState<LibrarySort>('queue')
  const [ascending, setAscending] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [inspectorActions, setInspectorActions] = useState<HTMLDivElement | null>(null)

  const [tagComposerOpen, setTagComposerOpen] = useState(false)
  const [tagInput, setTagInput] = useState('')
  const [editingTagId, setEditingTagId] = useState<string | null>(null)
  const [editingTagName, setEditingTagName] = useState('')

  const effectiveTagFilter = uiPrefs.hideTags ? null : tagFilter
  const visible = visibleTorrents(torrents, search, filter, sort, ascending, {
    tagId: effectiveTagFilter,
    torrentTags: uiPrefs.torrentTags,
  })
  const selected = selectedTorrent(visible, selectedId)
  const counts = libraryCounts(torrents)
  const queueCount = queueLength(torrents)

  const pushToast = useCallback((message: string, actionLabel?: string, onAction?: () => void) => {
    const id = toastCounter.current++
    setToasts(current => [...current.slice(-2), { id, message, actionLabel, onAction }])
    window.setTimeout(() => {
      setToasts(current => current.filter(item => item.id !== id))
    }, 5500)
  }, [])

  const updateUiPrefs = useCallback((updater: UiPrefs | ((current: UiPrefs) => UiPrefs)) => {
    setUiPrefs(current => {
      const next = typeof updater === 'function' ? updater(current) : updater
      saveUiPrefs(next)
      return next
    })
  }, [])

  useEffect(() => subscribeToSources(batch => setPendingSources(current => [...current, ...batch]), setError), [])

  useEffect(() => {
    const source = nextPendingSource(pendingSources, error)
    if (!source || opening.current || adding || draft || showSettings || document.querySelector('dialog[open]')) return
    setPendingSources(current => current.slice(1))
    void prepareSource(async () => source)
  })

  const refreshSettingsSnapshot = useCallback(async () => {
    try {
      const settings = await invoke<Settings>('get_settings')
      setSettingsSnapshot(settings)
      setAppearance({ language: settings.language, opacity: settings.opacity })
      if (!themeTouched.current && (settings.theme === 'light' || settings.theme === 'dark')) {
        setTheme(settings.theme)
      }
    } catch {
      setError('Не удалось загрузить настройки.')
    }
  }, [])

  useEffect(() => {
    void refreshSettingsSnapshot()
  }, [refreshSettingsSnapshot])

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
    const [a1, a2] = ACCENTS[uiPrefs.accent] ?? ACCENTS[0]
    const root = document.documentElement
    root.style.setProperty('--a', a1)
    root.style.setProperty('--a2', a2)

    const body = document.body
    body.classList.toggle('compact', uiPrefs.compact)
    body.classList.toggle('rail', uiPrefs.rail)
    body.classList.toggle('no-snow', !uiPrefs.snow)
    body.classList.toggle('no-tags', uiPrefs.hideTags)
    body.classList.toggle('no-itags', uiPrefs.hideInspectorTags)
    body.classList.toggle('no-tr', uiPrefs.hideTraffic)
    body.classList.toggle('no-lim', uiPrefs.hideLimit)
    body.classList.toggle('insp-open', mobileInspectorOpen)
  }, [uiPrefs, mobileInspectorOpen])

  useEffect(() => attachLiquidGlassPointerTracking(document), [])

  useEffect(() => {
    let active = true
    const subscription = listen<{ torrents: Torrent[]; stats: SessionStats }>('frost://snapshot', ({ payload }) => {
      if (!active) return
      setSnapshot(payload)
      const firstId = payload.torrents[0]?.id
      if (firstId) setSelectedId(current => current ?? firstId)

      setGlobalDownHistory(prev => appendSample(prev, payload.stats.downloadBps, 60))
      setGlobalUpHistory(prev => appendSample(prev, payload.stats.uploadBps, 60))
      setTorrentHistories(prev => {
        const next: Record<string, { down: number[]; up: number[] }> = {}
        for (const torrent of payload.torrents) {
          const existing = prev[torrent.id] ?? { down: [torrent.downloadBps], up: [torrent.uploadBps] }
          next[torrent.id] = {
            down: appendSample(existing.down, torrent.downloadBps, 40),
            up: appendSample(existing.up, torrent.uploadBps, 40),
          }
        }
        return next
      })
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

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (!target || target.matches('input, textarea, select')) {
        if (event.key === 'Escape' && target?.matches('input')) target.blur()
        return
      }
      if (document.querySelector('dialog[open]') || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === '/') {
        event.preventDefault()
        searchInputRef.current?.focus()
      } else if (event.key === '[') {
        updateUiPrefs(prev => ({ ...prev, rail: !prev.rail }))
      } else if (event.key === 'Escape') {
        setMobileInspectorOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [updateUiPrefs])

  async function control(action: WindowAction) {
    setError('')
    const message = await runWindowAction(getCurrentWindow(), action)
    if (message) setError(message)
  }

  async function togglePauseAll() {
    if (bulkBusy || torrents.length === 0) return
    const pausable = torrents.filter(torrent => availableTransferToggle(torrent.status) === 'pause')
    const resumable = torrents.filter(torrent => availableTransferToggle(torrent.status) === 'resume')
    const pauseMode = pausable.length > 0
    const batch = pauseMode ? pausable : resumable
    if (batch.length === 0) return

    setBulkBusy(true)
    setError('')
    try {
      await Promise.all(
        batch.map(torrent => invoke(pauseMode ? 'pause_torrent' : 'resume_torrent', { id: torrent.id })),
      )
    } catch (cause) {
      setError(typeof cause === 'string' ? cause : 'Не удалось выполнить действие.')
    } finally {
      setBulkBusy(false)
    }
  }

  async function toggleSpeedLimitSwitch() {
    if (!settingsSnapshot) return
    const dlActive = settingsSnapshot.downloadLimitBps > 0
    const ulActive = settingsSnapshot.uploadLimitBps > 0
    const isLimited = dlActive || ulActive
    if (isLimited) {
      const remembered = {
        downloadLimitBps: dlActive ? settingsSnapshot.downloadLimitBps : null,
        uploadLimitBps: ulActive ? settingsSnapshot.uploadLimitBps : null,
      }
      try {
        await invoke('set_speed_limits', { downloadLimitBps: 0, uploadLimitBps: 0 })
        updateUiPrefs(prev => ({ ...prev, lastLimits: remembered }))
        await refreshSettingsSnapshot()
      } catch (cause) {
        setError(typeof cause === 'string' ? cause : 'Не удалось выполнить действие.')
      }
      return
    }

    const restoreDl = uiPrefs.lastLimits.downloadLimitBps ?? 0
    const restoreUl = uiPrefs.lastLimits.uploadLimitBps ?? 0
    if (restoreDl <= 0 && restoreUl <= 0) {
      pushToast(t('Укажите ненулевой лимит скорости в настройках'))
      setShowSettings(true)
      return
    }
    try {
      await invoke('set_speed_limits', { downloadLimitBps: restoreDl, uploadLimitBps: restoreUl })
      await refreshSettingsSnapshot()
    } catch (cause) {
      setError(typeof cause === 'string' ? cause : 'Не удалось выполнить действие.')
    }
  }

  function submitNewTag() {
    const result = createTag(uiPrefs.tags, tagInput)
    if ('error' in result) {
      if (result.error === 'duplicate') {
        pushToast(
          language === 'en' ? `Tag "${result.normalized}" already exists` : `Метка «${result.normalized}» уже есть`,
        )
      }
      return
    }
    updateUiPrefs(prev => ({ ...prev, tags: result.tags }))
    setTagInput('')
    setTagComposerOpen(false)
  }

  function commitRenameTag(id: string) {
    if (editingTagId !== id) return
    const result = renameTag(uiPrefs.tags, id, editingTagName)
    setEditingTagId(null)
    if ('error' in result) {
      if (result.error === 'duplicate') {
        pushToast(
          language === 'en' ? `Tag "${result.normalized}" already exists` : `Метка «${result.normalized}» уже есть`,
        )
      }
      return
    }
    updateUiPrefs(prev => ({ ...prev, tags: result.tags }))
  }

  function handleDeleteTag(id: string) {
    const deleted = deleteTag(uiPrefs, id)
    if (!deleted) return
    updateUiPrefs(deleted.prefs)
    if (tagFilter === id) setTagFilter(null)
    pushToast(
      language === 'en' ? `Tag "${deleted.removed.name}" deleted` : `Метка «${deleted.removed.name}» удалена`,
      t('Отменить'),
      () => updateUiPrefs(prev => restoreDeletedTag(prev, deleted.removed, deleted.index, deleted.affectedTorrentIds)),
    )
  }

  function handleColumnSort(nextSort: LibrarySort) {
    if (sort === nextSort) {
      setAscending(value => !value)
    } else {
      setSort(nextSort)
      setAscending(nextSort === 'name' || nextSort === 'etaSeconds')
    }
  }

  const activeTag = uiPrefs.tags.find(tag => tag.id === effectiveTagFilter)
  const headingLabel = activeTag
    ? activeTag.name
    : t(filter === 'all' ? 'Все торренты' : filters.find(entry => entry[0] === filter)?.[1] ?? 'Все торренты')

  const hasPausable = torrents.some(torrent => availableTransferToggle(torrent.status) === 'pause')
  const limitsActive = Boolean(
    settingsSnapshot && (settingsSnapshot.downloadLimitBps > 0 || settingsSnapshot.uploadLimitBps > 0),
  )
  const limitSummary = settingsSnapshot && limitsActive
    ? [
        settingsSnapshot.downloadLimitBps > 0
          ? `↓ ${Math.round(settingsSnapshot.downloadLimitBps / 1024)}`
          : null,
        settingsSnapshot.uploadLimitBps > 0
          ? `↑ ${Math.round(settingsSnapshot.uploadLimitBps / 1024)}`
          : null,
      ]
        .filter(Boolean)
        .join(' · ') + ` ${t('КиБ/с')}`
    : t('не задан')

  const selectedHistory = selected ? torrentHistories[selected.id] : undefined

  return (
    <LanguageContext.Provider value={language}>
      <div
        className="blob"
        style={{ width: 620, height: 620, left: -140, top: -180, background: 'var(--b1)' }}
        aria-hidden="true"
      />
      <div
        className="blob"
        style={{ width: 560, height: 560, right: -120, bottom: -200, background: 'var(--b2)' }}
        aria-hidden="true"
      />
      <div
        className="blob"
        style={{ width: 380, height: 380, right: 300, top: 120, background: 'var(--b3)' }}
        aria-hidden="true"
      />

      <div className="shell win" id="win" ref={shellRef}>
        <SnowCanvas enabled={uiPrefs.snow} dark={theme === 'dark'} containerRef={shellRef} />

        <header className="wbar titlebar" data-tauri-drag-region>
          <svg className="snowcap" viewBox="0 0 1200 52" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="sg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fff" />
                <stop offset="52%" stopColor="#f2f8ff" stopOpacity=".95" />
                <stop offset="100%" stopColor="#b8dcff" stopOpacity=".76" />
              </linearGradient>
              <linearGradient id="sgb" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#dff0ff" stopOpacity=".72" />
                <stop offset="100%" stopColor="#87c4ff" stopOpacity=".32" />
              </linearGradient>
              <linearGradient id="sg2" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fff" />
                <stop offset="100%" stopColor="#fff" stopOpacity=".14" />
              </linearGradient>
            </defs>
            <path
              d="M0 0H1200V8C1150 11 1110 6 1060 9C1028 11 1014 20 994 20C974 20 972 38 960 38C948 38 946 18 924 17C898 16 882 11 846 13C818 15 814 46 798 46C782 46 778 19 750 18C720 17 704 32 686 32C668 32 658 14 628 13C594 12 586 28 570 28C554 28 546 13 518 14C488 15 478 48 462 48C446 48 440 20 416 19C396 18 394 35 382 35C370 35 362 14 334 13C300 12 284 22 262 22C240 22 228 12 204 14C178 16 170 43 154 43C138 43 132 19 110 20C94 21 94 34 82 34C70 34 64 16 42 16C22 16 12 19 0 21Z"
              fill="url(#sgb)"
            />
            <path
              d="M0 0H1200V6C1150 9 1110 4 1060 7C1028 9 1014 16 994 16C974 16 972 34 960 34C948 34 946 15 924 14C898 13 882 8 846 10C818 12 814 42 798 42C782 42 778 15 750 14C720 13 704 28 686 28C668 28 658 11 628 10C594 9 586 24 570 24C554 24 546 10 518 11C488 12 478 44 462 44C446 44 440 16 416 15C396 14 394 31 382 31C370 31 362 11 334 10C300 9 284 18 262 18C240 18 228 9 204 11C178 13 170 39 154 39C138 39 132 15 110 16C94 17 94 30 82 30C70 30 64 13 42 13C22 13 12 16 0 18Z"
              fill="url(#sg)"
            />
            <path
              d="M0 0H1200V3C1148 5 1108 2 1058 4C1024 5 1010 10 990 10C972 10 970 23 959 23C948 23 946 9 922 9C896 9 880 4 844 6C816 7 812 29 797 29C782 29 778 9 748 9C718 9 702 18 684 18C666 18 656 6 626 6C592 6 584 15 568 15C552 15 544 6 516 7C486 8 476 31 461 31C446 31 440 10 414 10C394 10 392 20 381 20C370 20 362 6 332 6C298 6 282 11 260 11C238 11 226 5 202 6C176 8 168 26 153 26C138 26 132 9 108 10C92 10 92 19 81 19C70 19 64 8 40 8C20 8 12 10 0 12Z"
              fill="url(#sg2)"
            />
            <g fill="#fff" opacity=".88">
              <ellipse cx="154" cy="34" rx="2.4" ry="2.2" />
              <ellipse cx="462" cy="39" rx="2.6" ry="2.4" />
              <ellipse cx="798" cy="37" rx="2.6" ry="2.4" />
              <ellipse cx="960" cy="29" rx="2" ry="1.8" />
              <circle cx="462" cy="49" r="2.1" opacity=".78" />
              <circle cx="798" cy="48" r="1.9" opacity=".72" />
            </g>
          </svg>
          <div className="wbar-left">
            <button
              type="button"
              className="wb wsnow"
              id="snowBtn"
              aria-label={t('Анимация снега')}
              aria-pressed={uiPrefs.snow}
              title={t('Анимация снега')}
              onClick={() => updateUiPrefs(prev => ({ ...prev, snow: !prev.snow }))}
            >
              <Snowflake size={13} aria-hidden="true" />
            </button>
          </div>
          <div className="wc controls window-controls">
            <button className="wb" type="button" aria-label={t('Свернуть')} title={t('Свернуть')} onClick={() => void control('minimize')}>
              <Minus size={14} aria-hidden="true" />
            </button>
            <button
              className="wb"
              type="button"
              aria-label={t('Развернуть или восстановить')}
              title={t('Развернуть или восстановить')}
              onClick={() => void control('toggleMaximize')}
            >
              <Square size={12} aria-hidden="true" />
            </button>
            <button className="wb wx close" type="button" aria-label={t('Закрыть')} title={t('Закрыть')} onClick={() => void control('hide')}>
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </header>

        <aside className="panel side sidebar library-sidebar" aria-label={t('Библиотека')}>
          <div className="brand">
            <MountainSnow size={18} aria-hidden="true" />
            <span>Frost</span>
            <button
              type="button"
              className="rb"
              id="railBtn"
              aria-label={t(uiPrefs.rail ? 'Развернуть меню ([)' : 'Свернуть меню ([)')}
              title={t(uiPrefs.rail ? 'Развернуть меню ([)' : 'Свернуть меню ([)')}
              aria-expanded={!uiPrefs.rail}
              onClick={() => updateUiPrefs(prev => ({ ...prev, rail: !prev.rail }))}
            >
              {uiPrefs.rail ? <ChevronRight size={14} aria-hidden="true" /> : <ChevronLeft size={14} aria-hidden="true" />}
            </button>
          </div>

          <div className="lbl">{t('Библиотека')}</div>
          <nav id="library-filter" className="library-filters" aria-label={t('Фильтр по состоянию')}>
            {filters.map(([value, label, Icon]) => {
              const pressed = filter === value && !effectiveTagFilter
              return (
                <button
                  key={value}
                  type="button"
                  className={`fb${pressed ? ' on' : ''}`}
                  data-filter={value}
                  aria-pressed={pressed}
                  title={`${t(label)} · ${counts[value]}`}
                  onClick={() => {
                    setFilter(value)
                    setTagFilter(null)
                  }}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{t(label)}</span>
                  <small>{counts[value]}</small>
                </button>
              )
            })}
          </nav>

          <div className="lbl tl" id="tagsLbl">
            <span>{t('Метки')}</span>
            <button
              type="button"
              className="tadd"
              id="tagAdd"
              aria-label={t('Добавить метку')}
              title={t('Добавить метку')}
              onClick={() => setTagComposerOpen(open => !open)}
            >
              +
            </button>
          </div>

          {tagComposerOpen && (
            <div className="tinw" id="tagWrap">
              <input
                className="tin"
                id="tagIn"
                maxLength={24}
                autoFocus
                placeholder={t('Название метки')}
                aria-label={t('Название новой метки')}
                value={tagInput}
                onChange={event => setTagInput(event.currentTarget.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter') submitNewTag()
                  else if (event.key === 'Escape') {
                    setTagInput('')
                    setTagComposerOpen(false)
                  }
                }}
              />
              <button
                type="button"
                className="tok"
                id="tagOk"
                disabled={!tagInput.trim()}
                aria-label={t('Подтвердить метку')}
                title={t('Создать метку')}
                onClick={submitNewTag}
              >
                <Check size={13} aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="tags" id="tags">
            {uiPrefs.tags.map(tag => {
              const count = torrents.filter(item => uiPrefs.torrentTags[item.id] === tag.id).length
              const active = effectiveTagFilter === tag.id
              if (editingTagId === tag.id) {
                return (
                  <div className="tg" key={tag.id}>
                    <input
                      className="tin tren"
                      maxLength={24}
                      autoFocus
                      aria-label={t('Название новой метки')}
                      value={editingTagName}
                      onChange={event => setEditingTagName(event.currentTarget.value)}
                      onBlur={() => commitRenameTag(tag.id)}
                      onKeyDown={event => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          commitRenameTag(tag.id)
                        } else if (event.key === 'Escape') {
                          setEditingTagId(null)
                        }
                      }}
                    />
                  </div>
                )
              }
              return (
                <div className="tg" key={tag.id}>
                  <button
                    type="button"
                    className={`fb${active ? ' on' : ''}`}
                    style={{ '--tc': tag.color } as React.CSSProperties}
                    aria-pressed={active}
                    title={`${tag.name} · ${count}`}
                    onDoubleClick={() => {
                      setEditingTagId(tag.id)
                      setEditingTagName(tag.name)
                    }}
                    onClick={() => setTagFilter(current => current === tag.id ? null : tag.id)}
                  >
                    <i className="dot" aria-hidden="true" />
                    <span>{tag.name}</span>
                    <small>{count}</small>
                  </button>
                  <button
                    type="button"
                    className="tedit"
                    aria-label={`${t('Переименовать')} ${tag.name}`}
                    title={t('Переименовать')}
                    onClick={() => {
                      setEditingTagId(tag.id)
                      setEditingTagName(tag.name)
                    }}
                  >
                    <Pencil size={11} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="tdel"
                    aria-label={`${t('Удалить метку')} ${tag.name}`}
                    title={t('Удалить метку')}
                    onClick={() => handleDeleteTag(tag.id)}
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                </div>
              )
            })}
          </div>

          <div className="grow" />

          {stats && (
            <section className="tr session-speeds" id="trBox" aria-label={t('Общая статистика')}>
              <div>
                <span>{t('Приём')}</span>
                <b>↓ {formatBytes(stats.downloadBps, language)}/{t('с')}</b>
              </div>
              <div>
                <span>{t('Отдача')}</span>
                <b>↑ {formatBytes(stats.uploadBps, language)}/{t('с')}</b>
              </div>
              <small className="hint" title={t('Скачано и отдано за сессию')}>
                {formatBytes(stats.downloadedBytes, language)} ↓ · {formatBytes(stats.uploadedBytes, language)} ↑ · {t('Активные')}: {stats.activeDownloads}
              </small>
              {uiPrefs.liveChart && (
                <Sparkline
                  width={180}
                  height={38}
                  series={[
                    { values: globalDownHistory, color: 'var(--a)' },
                    { values: globalUpHistory, color: '#30d158' },
                  ]}
                />
              )}
            </section>
          )}

          <div className="tr" id="limBox">
            <div className="lim">
              <span id="limL">
                {t('Лимит')}
                <b>{limitSummary}</b>
              </span>
              <button
                type="button"
                className="sw"
                id="limSw"
                role="switch"
                aria-checked={limitsActive}
                aria-label={t('Ограничить скорость')}
                title={t('Ограничить скорость')}
                onClick={() => void toggleSpeedLimitSwitch()}
              />
            </div>
          </div>
        </aside>

        <main className="library-main">
          <header className="tb library-heading library-toolbar">
            <div className="ttl">
              <h1>{headingLabel}</h1>
              <small className="library-subtitle">
                {torrents.length} · {stats?.activeDownloads ?? 0} {t('Активные').toLowerCase()} · ↓ {formatBytes(stats?.downloadBps ?? 0, language)}/{t('с')}
              </small>
            </div>

            <label className="chip sr search-field" id="srch">
              <Search size={14} aria-hidden="true" />
              <input
                ref={searchInputRef}
                id="library-search"
                type="search"
                aria-label={t('Поиск по названию')}
                placeholder={t('Поиск по названию')}
                value={search}
                onChange={event => setSearch(event.currentTarget.value)}
              />
              <kbd>/</kbd>
            </label>

            <button
              type="button"
              className="chip"
              id="all"
              disabled={bulkBusy || torrents.length === 0}
              title={t('Поставить на паузу или продолжить все')}
              onClick={() => void togglePauseAll()}
            >
              {hasPausable ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
              <span className="hide">{t(hasPausable ? 'Пауза всё' : 'Продолжить всё')}</span>
            </button>

            <div className="theme-toggle" role="group" aria-label={t('Тема оформления')}>
              <button
                type="button"
                id="themeBtn"
                className="tgl"
                role="switch"
                aria-checked={theme === 'dark'}
                aria-label={theme === 'dark' ? t('Светлая тема') : t('Тёмная тема')}
                title={t('Светлая / тёмная тема')}
                onClick={() => selectTheme(theme === 'dark' ? 'light' : 'dark')}
              >
                <i>{theme === 'dark' ? <Moon size={15} aria-hidden="true" /> : <Sun size={15} aria-hidden="true" />}</i>
              </button>
            </div>

            <button
              id="queue-settings"
              className="chip icon-button"
              type="button"
              disabled={adding}
              aria-label={t('Настройки')}
              title={t('Настройки')}
              onClick={() => setShowSettings(true)}
            >
              <SettingsIcon size={15} aria-hidden="true" />
            </button>

            <div className="add-controls source-actions">
              <button
                className="chip icon-button"
                type="button"
                aria-label={t('Добавить magnet')}
                title={t('Добавить magnet')}
                aria-expanded={showMagnet}
                disabled={adding}
                onClick={() => setShowMagnet(open => !open)}
              >
                <Magnet size={15} aria-hidden="true" />
              </button>
              <button
                className="chip go add"
                type="button"
                disabled={adding}
                onClick={() => void chooseTorrent()}
              >
                <Plus size={15} aria-hidden="true" />
                <span>{t('Добавить')}</span>
              </button>
            </div>
          </header>

          {showMagnet && (
            <form
              className="magnet-form"
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 18px 0' }}
              onSubmit={event => {
                event.preventDefault()
                const value = magnet.trim()
                if (value) void prepareSource(async () => ({ kind: 'magnet', value }))
              }}
            >
              <label htmlFor="magnet-source" className="hint">{t('Magnet-ссылка')}</label>
              <input
                id="magnet-source"
                className="tin"
                style={{ flex: 1, margin: 0 }}
                value={magnet}
                placeholder="magnet:?xt=urn:btih:…"
                disabled={adding}
                onChange={event => setMagnet(event.currentTarget.value)}
              />
              <button className="chip" type="submit" aria-label={t('Открыть magnet')} disabled={adding || !magnet.trim()}>
                {t(adding ? 'Открываю…' : 'Открыть')}
              </button>
            </form>
          )}

          <div className="sort-sync-bar library-tools">
            <select
              id="library-sort"
              aria-label={t('Сортировка')}
              value={sort}
              onChange={event => setSort(event.currentTarget.value as LibrarySort)}
            >
              <option value="queue">{t('По очереди')}</option>
              <option value="name">{t('Имя')}</option>
              <option value="downloadBps">{t('По скорости загрузки')}</option>
              <option value="uploadBps">{t('По скорости отдачи')}</option>
              <option value="totalBytes">{t('По размеру')}</option>
              <option value="progress">{t('По прогрессу')}</option>
              <option value="etaSeconds">{t('Осталось')}</option>
            </select>
            {sort !== 'queue' && (
              <button
                id="library-sort-direction"
                type="button"
                className="chip"
                style={{ height: 28, padding: '0 10px' }}
                title={t(ascending ? 'Сортировать по убыванию' : 'Сортировать по возрастанию')}
                aria-label={t(ascending ? 'Сортировать по убыванию' : 'Сортировать по возрастанию')}
                onClick={() => setAscending(value => !value)}
              >
                {ascending ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
              </button>
            )}
          </div>

          {visible.length > 0 && (
            <div className="cols library-columns">
              {(
                [
                  ['name', 'Имя'],
                  ['totalBytes', 'Размер'],
                  ['downloadBps', 'Скорость'],
                  ['etaSeconds', 'Осталось'],
                ] as const
              ).map(([columnSort, label]) => {
                const active = sort === columnSort
                return (
                  <button
                    key={columnSort}
                    type="button"
                    data-sort-col={columnSort}
                    className={`th${active ? ' on' : ''}`}
                    onClick={() => handleColumnSort(columnSort)}
                  >
                    <span>{t(label)}</span>
                    {active && (ascending ? <ArrowUp size={11} aria-hidden="true" /> : <ArrowDown size={11} aria-hidden="true" />)}
                  </button>
                )
              })}
              <span aria-hidden="true" />
            </div>
          )}

          <section className={visible.length ? 'list library populated' : 'list library'} aria-label={t('Библиотека')}>
            {visible.length ? (
              <ul className="transfers transfer-list">
                {visible.map((torrent, index) => {
                  const tagColor = uiPrefs.tags.find(tag => tag.id === uiPrefs.torrentTags[torrent.id])?.color
                  return (
                    <TransferRow
                      key={torrent.id}
                      torrent={torrent}
                      queueLength={queueCount}
                      tagColor={tagColor}
                      selected={torrent.id === selected?.id}
                      tabStop={selected ? torrent.id === selected.id : index === 0}
                      onSelect={id => {
                        setSelectedId(id)
                        setMobileInspectorOpen(true)
                      }}
                      actionHost={inspectorActions}
                      onError={setError}
                      onDetails={showTorrentDetails}
                      openingDialog={adding}
                    />
                  )
                })}
              </ul>
            ) : (
              <div className="empty">
                <div className="empty-icon">
                  <Inbox size={26} aria-hidden="true" />
                </div>
                <h2>{t(torrents.length ? 'Совпадений нет' : 'Библиотека пуста')}</h2>
                {torrents.length > 0 && (
                  <button
                    type="button"
                    className="chip"
                    onClick={() => {
                      setSearch('')
                      setFilter('all')
                      setTagFilter(null)
                    }}
                  >
                    {t('Сбросить поиск и фильтр')}
                  </button>
                )}
              </div>
            )}
          </section>

          {libraryError && <p role="alert" className="error" style={{ paddingInline: 18 }}>{t('Не удалось обновить библиотеку.')}</p>}
          {error && (
            <p role="alert" className="error" style={{ paddingInline: 18 }}>
              {t(error)}{' '}
              <button className="chip" style={{ height: 26, padding: '0 10px' }} type="button" onClick={() => setError('')}>
                {t('Понятно')}
              </button>
            </p>
          )}
        </main>

        <TransferInspector
          torrent={selected}
          detailsOpen={details !== null}
          tags={uiPrefs.tags}
          activeTagId={selected ? uiPrefs.torrentTags[selected.id] : undefined}
          hideTags={uiPrefs.hideInspectorTags}
          liveChart={uiPrefs.liveChart}
          downloadHistory={selectedHistory?.down ?? [selected?.downloadBps ?? 0, selected?.downloadBps ?? 0]}
          uploadHistory={selectedHistory?.up ?? [selected?.uploadBps ?? 0, selected?.uploadBps ?? 0]}
          onSetTag={(torrentId, nextTagId) =>
            updateUiPrefs(prev => ({
              ...prev,
              torrentTags: assignTorrentTag(prev.torrentTags, torrentId, nextTagId),
            }))
          }
          onCloseMobile={() => setMobileInspectorOpen(false)}
          onToast={message => pushToast(message)}
          onError={setError}
          actionHostRef={setInspectorActions}
        />

        {details && <AddTorrentDialog key={details.torrent.id} details={details} onClose={() => setDetails(null)} />}
        {draft && (
          <AddTorrentDialog
            {...draft}
            tags={uiPrefs.tags}
            hideTags={uiPrefs.hideTags}
            onTagAssigned={(torrentId, assignedTagId) => {
              updateUiPrefs(prev => ({
                ...prev,
                torrentTags: assignTorrentTag(prev.torrentTags, torrentId, assignedTagId),
              }))
            }}
            onClose={() => setDraft(null)}
          />
        )}
        {showSettings && (
          <QueueSettingsDialog
            theme={theme}
            uiPrefs={uiPrefs}
            onSelectTheme={selectTheme}
            onUiPrefs={updateUiPrefs}
            onAppearance={setAppearance}
            onClose={() => {
              setShowSettings(false)
              void refreshSettingsSnapshot()
            }}
          />
        )}
        {dragging && !draft && !showSettings && (
          <div className="drop-overlay dropov">{t('Отпустите файл .torrent')}</div>
        )}
      </div>

      <div className="toasts" role="status">
        {toasts.map(item => (
          <div className="toast" key={item.id}>
            <span>{item.message}</span>
            {item.actionLabel && item.onAction && (
              <button
                type="button"
                onClick={() => {
                  item.onAction?.()
                  setToasts(current => current.filter(candidate => candidate.id !== item.id))
                }}
              >
                {item.actionLabel}
              </button>
            )}
          </div>
        ))}
      </div>
    </LanguageContext.Provider>
  )
}
