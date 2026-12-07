import { invoke } from '@tauri-apps/api/core'
import { Pause, Play, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocale } from './locale'
import { Sparkline } from './Sparkline'
import type { Details } from './torrentPreview'
import { fileProgressPercent, formatBytes, formatEta, progressPercent, statusText, type Torrent } from './transfers'
import type { FrostTag } from './uiPrefs'

function inspectorStatus(torrent: Torrent, percent: number) {
  if (torrent.status === 'seeding') return 'seed'
  if (torrent.status === 'paused' && percent >= 100) return 'done'
  if (torrent.status === 'paused') return 'paused'
  if (torrent.status === 'error') return 'error'
  return 'down'
}

export function TransferInspector({
  torrent,
  detailsOpen,
  tags,
  activeTagId,
  hideTags,
  liveChart,
  downloadHistory,
  uploadHistory,
  onSetTag,
  onCloseMobile,
  onToast,
  onError,
  actionHostRef,
}: {
  torrent: Torrent | undefined
  detailsOpen: boolean
  tags: readonly FrostTag[]
  activeTagId: string | undefined
  hideTags: boolean
  liveChart: boolean
  downloadHistory: number[]
  uploadHistory: number[]
  onSetTag: (torrentId: string, tagId: string | null) => void
  onCloseMobile: () => void
  onToast: (message: string) => void
  onError: (error: string) => void
  actionHostRef: (element: HTMLDivElement | null) => void
}) {
  const { t, language } = useLocale()
  const id = torrent?.id
  const downloadedBytes = torrent?.downloadedBytes
  const status = torrent?.status
  const [filesState, setFilesState] = useState<{ id: string; result: Details | null }>()
  const [updatingFiles, setUpdatingFiles] = useState(false)
  const inFlightIdRef = useRef<string | null>(null)
  const pendingRefreshRef = useRef(false)

  useEffect(() => {
    if (!id || detailsOpen) return
    let active = true
    const loadDetails = () => {
      if (inFlightIdRef.current === id) {
        pendingRefreshRef.current = true
        return
      }
      inFlightIdRef.current = id
      pendingRefreshRef.current = false
      void invoke<Details>('get_torrent_details', { id })
        .then(result => {
          if (active) setFilesState({ id, result })
        })
        .catch(() => {
          if (active) setFilesState(prev => (prev?.id === id ? prev : { id, result: null }))
        })
        .finally(() => {
          if (inFlightIdRef.current === id) {
            inFlightIdRef.current = null
            if (active && pendingRefreshRef.current) {
              pendingRefreshRef.current = false
              loadDetails()
            }
          }
        })
    }
    loadDetails()
    return () => { active = false }
  }, [id, detailsOpen, downloadedBytes, status])

  function rate(bytes: number) {
    return bytes > 0 ? `${formatBytes(bytes, language)}/${t('с')}` : '—'
  }

  async function toggleFileSelection(fileIndex: number, nextSelected: boolean) {
    if (!torrent || !fileState?.result || updatingFiles) return
    const currentSelected = fileState.result.files.filter(f => f.selected).map(f => f.index)
    const nextIndices = nextSelected
      ? Array.from(new Set([...currentSelected, fileIndex]))
      : currentSelected.filter(index => index !== fileIndex)
    if (nextIndices.length === 0) return

    setUpdatingFiles(true)
    onError('')
    try {
      await invoke('set_file_priority', { id: torrent.id, selectedFiles: nextIndices })
      const refreshed = await invoke<Details>('get_torrent_details', { id: torrent.id })
      setFilesState({ id: torrent.id, result: refreshed })
    } catch (cause) {
      onError(typeof cause === 'string' ? cause : 'Не удалось изменить выбор файлов.')
    } finally {
      setUpdatingFiles(false)
    }
  }

  async function copyMagnet(target: Torrent) {
    const magnet = `magnet:?xt=urn:btih:${target.id}&dn=${encodeURIComponent(target.name)}`
    try {
      await navigator.clipboard.writeText(magnet)
      onToast(t('Magnet-ссылка скопирована'))
    } catch {
      onToast(target.id)
    }
  }

  const percent = torrent ? progressPercent(torrent) : 0
  const fileState = filesState?.id === id ? filesState : undefined
  const st = torrent ? inspectorStatus(torrent, percent) : 'down'
  const selectedFileCount = fileState?.result?.files.filter(f => f.selected).length ?? 0
  const selectedFileBytes = fileState?.result?.files
    .filter(f => f.selected)
    .reduce((sum, f) => sum + f.sizeBytes, 0) ?? 0

  const metrics = torrent
    ? [
        ['Приём', rate(torrent.downloadBps)],
        ['Отдача', rate(torrent.uploadBps)],
        ['Сиды / пиры', `${torrent.seeds ?? '—'} / ${torrent.peers ?? '—'}`],
        ['Осталось', formatEta(torrent.etaSeconds, language)],
        ['Рейтинг', torrent.ratio?.toLocaleString(language, { maximumFractionDigits: 2 }) ?? '—'],
        ['Место в очереди', torrent.queuePosition === null ? '—' : (torrent.queuePosition + 1).toLocaleString(language)],
      ]
    : []

  return (
    <aside
      className="panel insp inspector"
      aria-label={t('Подробности торрента')}
      data-status={torrent?.status}
      data-st={st}
    >
      {torrent ? (
        <div className="inspector-body ib" tabIndex={0} role="group" aria-label={t('Статистика передачи')}>
          <div className="ih">
            <span className="pill transfer-status">{t(statusText[torrent.status])}</span>
            <div className="ih-r">
              <button
                type="button"
                data-act="copy"
                aria-label={t('Скопировать magnet-ссылку')}
                title={t('Скопировать magnet-ссылку')}
                onClick={() => void copyMagnet(torrent)}
              >
                <svg
                  width={21}
                  height={21}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.85}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 7v6a8 8 0 0 0 16 0V7h-3.5v6a4.5 4.5 0 0 1-9 0V7zM4 10h3.5M16.5 10H20M13 2l-3 5.5h3.5L10.5 13" />
                </svg>
              </button>
              <button
                type="button"
                className="x"
                data-act="close"
                aria-label={t('Закрыть сведения')}
                onClick={onCloseMobile}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          <h2 title={torrent.name}>{torrent.name}</h2>

          {!hideTags && tags.length > 0 && (
            <div className="tgs" role="group" aria-label={t('Метка')}>
              <button
                type="button"
                aria-pressed={!activeTagId}
                style={{ '--tc': 'var(--sub)' } as React.CSSProperties}
                onClick={() => onSetTag(torrent.id, null)}
              >
                {t('Без метки')}
              </button>
              {tags.map(tag => (
                <button
                  key={tag.id}
                  type="button"
                  aria-pressed={activeTagId === tag.id}
                  style={{ '--tc': tag.color } as React.CSSProperties}
                  onClick={() => onSetTag(torrent.id, activeTagId === tag.id ? null : tag.id)}
                >
                  <i className="dot" style={{ width: 8, height: 8 }} aria-hidden="true" />
                  <span>{tag.name}</span>
                </button>
              ))}
            </div>
          )}

          <div className="inspector-progress">
            <div className="pr inspector-completion">
              <b>{percent}%</b>
              <span>
                {formatBytes(torrent.downloadedBytes, language)} {t('из')} {formatBytes(torrent.totalBytes, language)}
              </span>
            </div>
            <span className={`trk big${torrent.status === 'downloading' ? ' run' : ''}`} data-st={st}>
              <i className="bar" style={{ width: `${percent}%` }} />
              <progress value={percent} max={100} aria-label={t('Прогресс')} />
            </span>
          </div>

          <div className="mg inspector-metrics">
            {metrics.map(([label, value]) => (
              <div key={label}>
                <span>{t(label)}</span>
                <b>{value}</b>
              </div>
            ))}
          </div>

          {liveChart && (
            <div className="chart">
              <span>{t('Скорость за последние 40 с')}</span>
              <Sparkline
                width={260}
                height={60}
                series={[
                  { values: downloadHistory, color: 'var(--a)' },
                  { values: uploadHistory, color: '#30d158' },
                ]}
              />
            </div>
          )}

          <section className="inspector-files" id="ifiles">
            <div className="ifiles-head">
              <b>{t('Файлы')}</b>
              {fileState?.result && (
                <span>
                  {' '}· {t('Выбрано')} {selectedFileCount} {t('из')} {fileState.result.files.length} · {formatBytes(selectedFileBytes, language)}
                </span>
              )}
            </div>
            {fileState?.result ? (
              <div>
                {fileState.result.files.map(file => {
                  const disableToggle = updatingFiles || torrent.status === 'checking' || (file.selected && selectedFileCount <= 1)
                  const fileDownloaded = file.downloadedBytes ?? 0
                  const filePercent = fileProgressPercent(fileDownloaded, file.sizeBytes)
                  const fileStatus = !file.selected
                    ? 'paused'
                    : filePercent >= 100
                      ? 'done'
                      : torrent.status === 'error'
                        ? 'error'
                        : torrent.status === 'paused'
                          ? 'paused'
                          : 'down'
                  const fileRunning = file.selected && torrent.status === 'downloading' && filePercent < 100
                  const toggleLabel = t(file.selected ? 'Приостановить файл' : 'Возобновить файл')
                  return (
                    <div
                      key={file.index}
                      className={`fl${file.selected ? '' : ' off'}${fileRunning ? ' run' : ''}`}
                      data-st={fileStatus}
                      title={`${file.path} · ${formatBytes(file.sizeBytes, language)} (${filePercent}%)`}
                    >
                      <input
                        type="checkbox"
                        id={`inspector-file-${file.index}`}
                        checked={file.selected}
                        disabled={disableToggle}
                        onChange={event => void toggleFileSelection(file.index, event.currentTarget.checked)}
                      />
                      <label className="fn" htmlFor={`inspector-file-${file.index}`}>
                        {file.path}
                      </label>
                      <em>
                        {fileDownloaded > 0 && fileDownloaded < file.sizeBytes
                          ? `${formatBytes(fileDownloaded, language)} / ${formatBytes(file.sizeBytes, language)} · ${filePercent}%`
                          : `${formatBytes(file.sizeBytes, language)} · ${filePercent}%`}
                        {!file.selected ? ` · ${language === 'en' ? 'skipped' : 'пропущен'}` : ''}
                      </em>
                      <span className="trk" aria-hidden="true">
                        <i className="bar" style={{ width: `${filePercent}%` }} />
                      </span>
                      <button
                        type="button"
                        className="fl-act"
                        aria-label={toggleLabel}
                        title={toggleLabel}
                        disabled={disableToggle}
                        onClick={() => void toggleFileSelection(file.index, !file.selected)}
                      >
                        {file.selected ? <Pause size={12} aria-hidden="true" /> : <Play size={12} aria-hidden="true" />}
                      </button>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="hint">{t(fileState ? 'Не удалось получить список файлов.' : 'Загружаю список файлов…')}</p>
            )}
          </section>
        </div>
      ) : (
        <p className="inspector-placeholder inspector-empty">{t('Выберите торрент, чтобы увидеть подробности')}</p>
      )}
      <div className="inspector-actions" ref={actionHostRef} />
    </aside>
  )
}
