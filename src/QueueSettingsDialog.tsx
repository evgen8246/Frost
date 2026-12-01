import { invoke } from '@tauri-apps/api/core'
import { useEffect, useRef, useState } from 'react'
import { saveQueueSettings, type QueueFields, type Settings } from './queueSettings'

export function QueueSettingsDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [fields, setFields] = useState<QueueFields>({ maxActiveDownloads: '', downloadLimitKib: '', uploadLimitKib: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const element = dialog.current!
    let active = true
    element.showModal()
    void invoke<Settings>('get_settings').then(current => {
      if (!active) return
      setSettings(current)
      setFields({
        maxActiveDownloads: String(current.maxActiveDownloads),
        downloadLimitKib: String(current.downloadLimitBps / 1024),
        uploadLimitKib: String(current.uploadLimitBps / 1024),
      })
    }).catch(cause => {
      if (active) setError(typeof cause === 'string' ? cause : 'Не удалось загрузить настройки очереди.')
    })
    return () => {
      active = false
      element.close()
    }
  }, [])

  async function save() {
    if (!settings || saving) return
    setSaving(true)
    setError('')
    try {
      await saveQueueSettings(settings, fields)
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : typeof cause === 'string' ? cause : 'Не удалось сохранить настройки очереди.')
    } finally {
      setSaving(false)
    }
  }

  return <dialog ref={dialog} className="add-dialog queue-settings" aria-labelledby="queue-title" onCancel={event => {
    event.preventDefault()
    if (!saving) onClose()
  }}>
    <h2 id="queue-title">Очередь и скорость</h2>
    <form onSubmit={event => { event.preventDefault(); void save() }}>
      <fieldset disabled={!settings || saving}>
        <legend>Параллельные загрузки</legend>
        <label htmlFor="max-active-downloads">Одновременных загрузок</label>
        <input id="max-active-downloads" type="number" min="1" max="4294967295" step="1" required
          value={fields.maxActiveDownloads} onChange={event => setFields({ ...fields, maxActiveDownloads: event.target.value })} />
      </fieldset>
      <fieldset disabled={!settings || saving}>
        <legend>Общие ограничения скорости</legend>
        <label htmlFor="download-limit-kib">Загрузка, КиБ/с</label>
        <input id="download-limit-kib" type="number" min="0" step="any" required aria-describedby="speed-hint"
          value={fields.downloadLimitKib} onChange={event => setFields({ ...fields, downloadLimitKib: event.target.value })} />
        <label htmlFor="upload-limit-kib">Отдача, КиБ/с</label>
        <input id="upload-limit-kib" type="number" min="0" step="any" required aria-describedby="speed-hint"
          value={fields.uploadLimitKib} onChange={event => setFields({ ...fields, uploadLimitKib: event.target.value })} />
        <p id="speed-hint">0 снимает ограничение. Минимальная скорость с ограничением — 16 КиБ/с.</p>
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="secondary" disabled={saving} onClick={onClose}>Отмена</button>
        <button id="save-queue-settings" type="submit" className="add" disabled={!settings || saving}>Сохранить</button>
      </div>
    </form>
  </dialog>
}
