import { invoke } from '@tauri-apps/api/core'
import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createFileRefresh } from './fileRefresh'
import { useLocale } from './locale'
import type { Details } from './torrentPreview'
import { fileProgressPercent, formatBytes, type Torrent } from './transfers'

interface Props {
  torrent: Torrent
  detailsOpen: boolean
  onError: (message: string) => void
}

export function InspectorFiles({ torrent, detailsOpen, onError }: Props) {
  const { language, t } = useLocale()
  const { id, downloadedBytes, status } = torrent
  const [details, setDetails] = useState<Details | null>()
  const [updatingFiles, setUpdatingFiles] = useState(false)
  const refresh = useRef<(() => Promise<void>) | null>(null)

  useEffect(() => {
    if (detailsOpen || updatingFiles) return
    const loader = createFileRefresh(
      () => invoke<Details>('get_torrent_details', { id }),
      result => setDetails(previous => result ?? previous ?? null),
    )
    refresh.current = loader.refresh
    return () => {
      refresh.current = null
      loader.dispose()
    }
  }, [id, detailsOpen, updatingFiles])

  useEffect(() => {
    void refresh.current?.()
  }, [id, detailsOpen, updatingFiles, downloadedBytes, status])

  const selected = details?.files.filter(file => file.selected) ?? []
  const selectedFileCount = selected.length
  const selectedFileBytes = selected.reduce((total, file) => total + file.sizeBytes, 0)

  async function toggleFileSelection(fileIndex: number, nextSelected: boolean) {
    if (!details || updatingFiles) return
    const currentSelected = selected.map(f => f.index)
    const nextIndices = nextSelected
      ? Array.from(new Set([...currentSelected, fileIndex]))
      : currentSelected.filter(index => index !== fileIndex)
    if (nextIndices.length === 0) return

    setUpdatingFiles(true)
    onError('')
    try {
      await invoke('set_file_priority', { id: torrent.id, selectedFiles: nextIndices })
      // Keep the next click consistent while the effect refreshes progress.
      const indices = new Set(nextIndices)
      setDetails({
        ...details,
        files: details.files.map(file => ({ ...file, selected: indices.has(file.index) })),
      })
    } catch (cause) {
      onError(typeof cause === 'string' ? cause : 'Не удалось изменить выбор файлов.')
    } finally {
      setUpdatingFiles(false)
    }
  }

  return (
    <section className="inspector-files" id="ifiles">
      <div className="ifiles-head">
        <b>{t('Файлы')}</b>
        {details && (
          <span>
            {' '}· {t('Выбрано')} {selectedFileCount} {t('из')} {details.files.length} · {formatBytes(selectedFileBytes, language)}
          </span>
        )}
      </div>
      {details ? (
        <div>
          {details.files.map(file => {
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
        <p className="hint">{t(details === null ? 'Не удалось получить список файлов.' : 'Загружаю список файлов…')}</p>
      )}
    </section>
  )
}
