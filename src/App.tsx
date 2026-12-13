import { LibraryToolbar } from './LibraryToolbar'
import { nextSpeedLimits } from './queueSettings'
import { useTorrentIntake } from './useTorrentIntake'
import { useToasts } from './useToasts'
import { useWindowAppearance } from './useWindowAppearance'
import { useClientSettings } from './useClientSettings'
import { useTransferSnapshot } from './useTransferSnapshot'
import { invoke } from '@tauri-apps/api/core'
import { ArrowDown, ArrowUp, Inbox } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { TransferRow } from './TransferRow'
import { TransferInspector } from './TransferInspector'
import { AddTorrentDialog, MagnetConsentDialog } from './AddTorrentDialog'
import { QueueSettingsDialog } from './QueueSettingsDialog'
import type { Details } from './torrentPreview'
import { selectedTorrent, visibleTorrents, type LibraryFilter, type LibrarySort } from './library'
import { LanguageContext, translate } from './locale'
import { LibrarySidebar, filters } from './LibrarySidebar'
import { WindowTitleBar } from './WindowTitleBar'
import { TransferTrafficPanel } from './TransferTrafficPanel'
import { SnowCanvas } from './SnowCanvas'
import {
  assignTorrentTag,
  loadUiPrefs,
  saveUiPrefs,
  type UiPrefs,
} from './uiPrefs'

const entryMs = Math.round(performance.now())

export function App() {
  const [uiPrefs, setUiPrefs] = useState<UiPrefs>(() => loadUiPrefs())
  const [error, setError] = useState('')
  const { appearance, setAppearance, theme, selectTheme, settingsSnapshot, refreshSettingsSnapshot } =
    useClientSettings(setError)
  const language = appearance.language
  const t = useCallback((text: string) => translate(language, text), [language])
  const [details, setDetails] = useState<Details | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const { adding, magnetConsent, draft, closeDraft, dragging, addMagnet, chooseTorrent } =
    useTorrentIntake({ details, error, showSettings, setError, setShowSettings })
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false)
  const { toasts, pushToast, dismissToast } = useToasts()
  const shellRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<LibraryFilter>('all')
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [sort, setSort] = useState<LibrarySort>('queue')
  const [ascending, setAscending] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const { torrents, stats, globalDownHistory, globalUpHistory, torrentHistories, libraryError } =
    useTransferSnapshot(firstId => setSelectedId(current => current ?? firstId))

  // Commit the library before starting a second WebView. An early tray click
  // can still open the menu directly, even if the initial snapshot is delayed.
  const libraryReady = stats !== null
  useEffect(() => {
    if (libraryReady) {
      void invoke('prewarm_tray', { entryMs, readyMs: Math.round(performance.now()) }).catch(() => {})
    }
  }, [libraryReady])

  const [inspectorActions, setInspectorActions] = useState<HTMLDivElement | null>(null)

  const selectRow = useCallback((id: string) => {
    setSelectedId(id)
    setMobileInspectorOpen(true)
  }, [])

  const effectiveTagFilter = uiPrefs.hideTags ? null : tagFilter
  const visible = visibleTorrents(torrents, search, filter, sort, ascending, {
    tagId: effectiveTagFilter,
    torrentTags: uiPrefs.torrentTags,
  })
  const selected = selectedTorrent(visible, selectedId)

  const updateUiPrefs = useCallback((updater: UiPrefs | ((current: UiPrefs) => UiPrefs)) => {
    setUiPrefs(current => {
      const next = typeof updater === 'function' ? updater(current) : updater
      saveUiPrefs(next)
      return next
    })
  }, [])

  useWindowAppearance(appearance, theme, uiPrefs, mobileInspectorOpen)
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

  async function toggleSpeedLimitSwitch() {
    if (!settingsSnapshot) return
    const next = nextSpeedLimits(settingsSnapshot, uiPrefs.lastLimits)
    if (!next) {
      pushToast(t('Укажите ненулевой лимит скорости в настройках'))
      setShowSettings(true)
      return
    }
    try {
      await invoke('set_speed_limits', next.limits)
      const remembered = next.remembered
      if (remembered) updateUiPrefs(prev => ({ ...prev, lastLimits: remembered }))
      await refreshSettingsSnapshot()
    } catch (cause) {
      setError(typeof cause === 'string' ? cause : 'Не удалось выполнить действие.')
    }
  }

  function setTorrentTag(torrentId: string, tagId: string | null) {
    updateUiPrefs(prev => ({
      ...prev,
      torrentTags: assignTorrentTag(prev.torrentTags, torrentId, tagId),
    }))
  }

  function handleColumnSort(nextSort: LibrarySort) {
    if (sort !== nextSort) {
      setSort(nextSort)
      setAscending(true)
    } else if (ascending) {
      setAscending(false)
    } else {
      setSort('queue')
      setAscending(false)
    }
  }

  const activeTag = uiPrefs.tags.find(tag => tag.id === effectiveTagFilter)
  const headingLabel = activeTag
    ? activeTag.name
    : t(filter === 'all' ? 'Все торренты' : filters.find(entry => entry[0] === filter)?.[1] ?? 'Все торренты')

  const selectedHistory = selected ? torrentHistories[selected.id] : undefined

  return (
    <LanguageContext.Provider value={language}>
      <div
        className="blob"
        style={{ width: 380, height: 380, left: -100, top: -120, background: 'var(--b1)' }}
        aria-hidden="true"
      />
      <div
        className="blob"
        style={{ width: 340, height: 340, right: -90, bottom: -120, background: 'var(--b2)' }}
        aria-hidden="true"
      />
      <div
        className="blob"
        style={{ width: 220, height: 220, right: 240, top: 140, background: 'var(--b3)' }}
        aria-hidden="true"
      />

      <div className="shell win" id="win" ref={shellRef}>
        <SnowCanvas enabled={uiPrefs.snow} dark={theme === 'dark'} containerRef={shellRef} />

        <WindowTitleBar
          snow={uiPrefs.snow}
          onToggleSnow={() => updateUiPrefs(prev => ({ ...prev, snow: !prev.snow }))}
          onError={setError}
        />

        <LibrarySidebar
          torrents={torrents}
          uiPrefs={uiPrefs}
          updateUiPrefs={updateUiPrefs}
          filter={filter}
          setFilter={setFilter}
          effectiveTagFilter={effectiveTagFilter}
          setTagFilter={setTagFilter}
          pushToast={pushToast}
        >
          <TransferTrafficPanel
            stats={stats}
            downloadHistory={globalDownHistory}
            uploadHistory={globalUpHistory}
            liveChart={uiPrefs.liveChart}
            settings={settingsSnapshot}
            onToggleLimit={toggleSpeedLimitSwitch}
          />
        </LibrarySidebar>

        <main className="library-main">
          <LibraryToolbar
            headingLabel={headingLabel}
            torrents={torrents}
            stats={stats}
            searchInputRef={searchInputRef}
            search={search}
            setSearch={setSearch}
            theme={theme}
            selectTheme={selectTheme}
            adding={adding}
            chooseTorrent={chooseTorrent}
            addMagnet={addMagnet}
            openSettings={() => setShowSettings(true)}
            onError={setError}
          />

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
                      {...torrent}
                      tagColor={tagColor}
                      selected={torrent.id === selected?.id}
                      tabStop={selected ? torrent.id === selected.id : index === 0}
                      onSelect={selectRow}
                      actionHost={inspectorActions}
                      onError={setError}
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
          onSetTag={setTorrentTag}
          onCloseMobile={() => setMobileInspectorOpen(false)}
          onToast={message => pushToast(message)}
          onError={setError}
          actionHostRef={setInspectorActions}
        />

        {magnetConsent && <MagnetConsentDialog onAnswer={magnetConsent.answer} />}
        {details && <AddTorrentDialog key={details.torrent.id} details={details} onClose={() => setDetails(null)} />}
        {draft && (
          <AddTorrentDialog
            {...draft}
            tags={uiPrefs.tags}
            hideTags={uiPrefs.hideTags}
            onTagAssigned={setTorrentTag}
            onClose={closeDraft}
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
                  dismissToast(item.id)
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
