import { useLocale } from './locale'
import { invoke } from '@tauri-apps/api/core'
import { open } from '@tauri-apps/plugin-dialog'
import { useEffect, useRef, useState } from 'react'
import { selectedFiles, type Preview, type TorrentSource } from './torrentPreview'
import { formatBytes } from './transfers'

export function AddTorrentDialog({ source, preview, onClose }: {
  source: TorrentSource
  preview: Preview
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { language, t } = useLocale()
  const [indices, setIndices] = useState(preview.files.filter(file => file.selected).map(file => file.index))
  const [downloadDir, setDownloadDir] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const selection = selectedFiles(preview.files, indices)
  const size = selection.reduce((sum, file) => sum + file.sizeBytes, 0)

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  async function chooseFolder() {
    setBusy(true)
    setError('')
    try {
      const directory = await open({ directory: true, multiple: false })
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
      const fromMagnet = source.kind === 'magnet'
      await invoke(fromMagnet ? 'add_magnet' : 'add_torrent', {
        [fromMagnet ? 'magnet' : 'path']: source.value,
        downloadDir, selectedFiles: selection.map(file => file.index), expectedId: preview.id,
      })
      onClose()
    } catch (cause) {
      setError(typeof cause === 'string' ? cause : 'Не удалось добавить торрент.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="add-dialog" aria-labelledby="add-torrent-title" onCancel={event => {
      event.preventDefault()
      if (!busy) onClose()
    }}>
      <h2 id="add-torrent-title">{t('Добавить торрент')}</h2>
      <p className="torrent-preview-name">{preview.name}</p>
      <div className="destination">
        <div>
          <strong>{t('Папка назначения')}</strong>
          <div title={downloadDir ?? undefined}>{downloadDir ?? t('По умолчанию · Загрузки / Frost')}</div>
        </div>
        <button className="secondary" type="button" disabled={busy} onClick={() => void chooseFolder()}>{t('Выбрать папку')}</button>
      </div>
      <fieldset disabled={busy}>
        <legend>{t('Файлы')}</legend>
        <div className="file-options">
          {preview.files.map(file => (
            <label className="file-option" key={file.index}>
              <input type="checkbox" checked={indices.includes(file.index)} onChange={event => {
                const checked = event.currentTarget.checked
                setIndices(current => checked ? [...current, file.index] : current.filter(index => index !== file.index))
              }} />
              <span title={file.path}>{file.path}</span>
              <span className="file-size">{formatBytes(file.sizeBytes, language)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="selection-summary">{t('Выбрано')} {selection.length} {t('из')} {preview.files.length} · {formatBytes(size, language)}</p>
      {error && <p role="alert" className="error">{t(error)}</p>}
      <div className="dialog-actions">
        <button className="secondary" type="button" disabled={busy} onClick={onClose}>{t('Отмена')}</button>
        <button className="add" type="button" aria-label={t('Скачать')} disabled={busy || selection.length === 0}
          onClick={() => void submit()}>{t('Скачать')}</button>
      </div>
    </dialog>
  )
}
