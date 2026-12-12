import { Magnet, Moon, Pause, Play, Plus, Search, Settings as SettingsIcon, Sun } from 'lucide-react'
import { useState } from 'react'
import { useLocale } from './locale'
import { formatBytes, type Torrent } from './transfers'
import type { TransferSnapshot } from './transferSnapshot'
import { useBulkTransferToggle } from './useBulkTransferToggle'
import type { Theme } from './useWindowAppearance'

interface Props {
  headingLabel: string
  torrents: Torrent[]
  stats: TransferSnapshot['stats'] | null
  searchInputRef: React.Ref<HTMLInputElement>
  search: string
  setSearch: (text: string) => void
  theme: Theme
  selectTheme: (theme: Theme) => void
  adding: boolean
  chooseTorrent: () => Promise<void>
  addMagnet: (value: string) => void
  openSettings: () => void
  onError: (message: string) => void
}

export function LibraryToolbar({
  headingLabel, torrents, stats, searchInputRef, search, setSearch, theme, selectTheme,
  adding, chooseTorrent, addMagnet, openSettings, onError,
}: Props) {
  const { t, language } = useLocale()
  const [showMagnet, setShowMagnet] = useState(false)
  const [magnet, setMagnet] = useState('')
  const { hasPausable, bulkBusy, togglePauseAll } = useBulkTransferToggle(torrents, onError)

  return (
    <>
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
            placeholder={t('Поиск')}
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
          onClick={() => openSettings()}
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
          style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: '8px 18px 0' }}
          onSubmit={event => {
            event.preventDefault()
            const value = magnet.trim()
            if (value) addMagnet(value)
          }}
        >
          <label htmlFor="magnet-source" className="hint">{t('Magnet-ссылка')}</label>
          <input
            id="magnet-source"
            className="tin"
            style={{ flex: '1 1 140px', minWidth: 140, margin: 0 }}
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
    </>
  )
}
