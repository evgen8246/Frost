import { saveFileSelection } from './fileSelection'
import { useLocale } from './locale'
import { invoke } from '@tauri-apps/api/core'
import { open } from '@tauri-apps/plugin-dialog'
import { useEffect, useRef, useState } from 'react'
import { selectedFiles, setFileSelected, type Details, type Preview, type TorrentSource } from './torrentPreview'
import { formatBytes } from './transfers'
import type { FrostTag } from './uiPrefs'

import type { Settings } from './queueSettings'

const lastDownloadFolderKey = 'frost.lastDownloadFolder'

function readLastDownloadFolder() {
  try {
    return localStorage.getItem(lastDownloadFolderKey)
  } catch {
    return null
  }
}

export function AddTorrentDialog(
  props: ({ source: TorrentSource; preview: Preview } | { details: Details }) & {
    tags?: readonly FrostTag[]
    hideTags?: boolean
    initialTagId?: string | null
    onTagAssigned?: (torrentId: string, tagId: string | null) => void
    onClose: () => void
  },
) {
  const { onClose, tags = [], hideTags = false, initialTagId = null, onTagAssigned } = props
  const details = 'details' in props ? props.details : null
  const files = 'preview' in props ? props.preview.files : props.details.files
  const name = 'preview' in props ? props.preview.name : props.details.torrent.name
  const submitLabel = details ? 'Сохранить' : 'Скачать'
  const dialog = useRef<HTMLDialogElement>(null)
  const { language, t } = useLocale()
  const [indices, setIndices] = useState(() => new Set(files.filter(file => file.selected).map(file => file.index)))
  const [downloadDir, setDownloadDir] = useState<string | null>(() => details ? null : readLastDownloadFolder())
  const [defaultDir, setDefaultDir] = useState<string | null>(null)
  const destination = downloadDir ?? defaultDir
  const [tagId, setTagId] = useState<string | null>(initialTagId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const selection = selectedFiles(files, indices)
  const size = selection.reduce((sum, file) => sum + file.sizeBytes, 0)

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  useEffect(() => {
    if (details) return
    let active = true
    void invoke<Settings>('get_settings').then(settings => {
      if (active) setDefaultDir(settings.downloadDir)
    }).catch(() => {})
    return () => { active = false }
  }, [details])

  async function chooseFolder() {
    setBusy(true)
    setError('')
    try {
      const directory = await open({ directory: true, multiple: false, defaultPath: destination ?? undefined })
      if (directory) setDownloadDir(directory)
    } catch {
      setError('Не удалось выбрать папку.')
    } finally {
      setBusy(false)
    }
  }

  async function submit() {
    setBusy(true)
    setError('')
    try {
      const chosenFiles = selection.map(file => file.index)
      if ('source' in props) {
        const fromMagnet = props.source.kind === 'magnet'
        await invoke(fromMagnet ? 'add_magnet' : 'add_torrent', {
          [fromMagnet ? 'magnet' : 'path']: props.source.value,
          downloadDir: destination,
          selectedFiles: chosenFiles,
          expectedId: props.preview.id,
        })
        if (destination) {
          try {
            localStorage.setItem(lastDownloadFolderKey, destination)
          } catch {
            // The torrent is already added, even if preferences cannot be written.
          }
        }
        if (onTagAssigned && tagId) {
          onTagAssigned(props.preview.id, tagId)
        }
      } else {
        await saveFileSelection(props.details.torrent.id, chosenFiles)
      }
      onClose()
    } catch (cause) {
      setError(typeof cause === 'string' ? cause : (details ? 'Не удалось изменить выбор файлов.' : 'Не удалось добавить торрент.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      id="addDlg"
      className="add-dialog"
      aria-labelledby="add-torrent-title"
      onCancel={event => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <h2 id="add-torrent-title">{t(details ? 'Подробности торрента' : 'Добавить торрент')}</h2>
      <p className="torrent-preview-name">{name}</p>
      <div className="destination">
        <div>
          <strong>{t('Папка назначения')}</strong>
          <div title={details?.downloadDir ?? destination ?? undefined}>
            {details?.downloadDir ?? destination ?? t('По умолчанию · Загрузки / Frost')}
          </div>
        </div>
        {!details && downloadDir && defaultDir && downloadDir !== defaultDir && (
          <button className="secondary" type="button" disabled={busy} onClick={() => setDownloadDir(null)}>
            {t('По умолчанию')}
          </button>
        )}
        {!details && (
          <button className="secondary" type="button" disabled={busy} onClick={() => void chooseFolder()}>
            {t('Выбрать папку')}
          </button>
        )}
      </div>

      {!details && !hideTags && tags.length > 0 && (
        <div className="fld">
          <span>{t('Метка')}</span>
          <div className="tgs" role="group" aria-label={t('Метка')}>
            <button
              type="button"
              aria-pressed={!tagId}
              style={{ '--tc': 'var(--sub)' } as React.CSSProperties}
              onClick={() => setTagId(null)}
            >
              {t('Без метки')}
            </button>
            {tags.map(tag => (
              <button
                key={tag.id}
                type="button"
                aria-pressed={tagId === tag.id}
                style={{ '--tc': tag.color } as React.CSSProperties}
                onClick={() => setTagId(tagId === tag.id ? null : tag.id)}
              >
                <i className="dot" style={{ width: 8, height: 8 }} aria-hidden="true" />
                <span>{tag.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <fieldset disabled={busy}>
        <legend>{t('Файлы')}</legend>
        <div className="file-options">
          {files.map(file => (
            <label className="file-option" key={file.index}>
              <input
                type="checkbox"
                checked={indices.has(file.index)}
                onChange={event => {
                  const checked = event.currentTarget.checked
                  setIndices(current => setFileSelected(current, file.index, checked))
                }}
              />
              <span title={file.path}>{file.path}</span>
              <span className="file-size">{formatBytes(file.sizeBytes, language)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <p className="selection-summary">
        {t('Выбрано')} {selection.length} {t('из')} {files.length} · {formatBytes(size, language)}
      </p>
      {error && <p role="alert" className="error">{t(error)}</p>}
      <div className="dialog-actions end">
        <button className="secondary" type="button" disabled={busy} onClick={onClose}>
          {t('Отмена')}
        </button>
        <button
          className="add go"
          type="button"
          aria-label={t(submitLabel)}
          disabled={busy || selection.length === 0}
          onClick={() => void submit()}
        >
          {t(submitLabel)}
        </button>
      </div>
    </dialog>
  )
}

export function MagnetConsentDialog({ onAnswer }: { onAnswer: (allowed: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { t } = useLocale()

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="add-dialog"
      aria-labelledby="magnet-consent-title"
      aria-describedby="magnet-consent-description"
      onCancel={event => {
        event.preventDefault()
        onAnswer(false)
      }}
    >
      <h2 id="magnet-consent-title">{t('Предпросмотр magnet')}</h2>
      <p id="magnet-consent-description">
        {t('Для получения списка файлов Frost может связаться с трекерами, DHT и пирами. Они могут увидеть ваш IP-адрес.')}
      </p>
      <div className="dialog-actions">
        <button className="secondary" type="button" autoFocus onClick={() => onAnswer(false)}>
          {t('Отмена')}
        </button>
        <button className="add" type="button" onClick={() => onAnswer(true)}>
          {t('Получить метаданные')}
        </button>
      </div>
    </dialog>
  )
}
