import { invoke } from '@tauri-apps/api/core'
import { useEffect, useRef, useState } from 'react'
import { saveQueueSettings, type QueueFields, type Settings } from './queueSettings'
import { defaultAppearance, useLocale, type Appearance, type Language } from './locale'

export function QueueSettingsDialog({ onClose, onAppearance }: { onClose: () => void; onAppearance: (appearance: Appearance) => void }) {
  const { t } = useLocale()
  const [appearance, setAppearance] = useState<Appearance>(defaultAppearance)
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
      setAppearance({ language: current.language, opacity: current.opacity })
      setFields({
        maxActiveDownloads: String(current.maxActiveDownloads),
        downloadLimitKib: String(current.downloadLimitBps / 1024),
        uploadLimitKib: String(current.uploadLimitBps / 1024),
        autostart: current.autostart,
        notifications: current.notifications,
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
      await saveQueueSettings(settings, fields, appearance)
      onAppearance(appearance)
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : typeof cause === 'string' ? cause : 'Не удалось сохранить настройки очереди.')
    } finally {
      setSaving(false)
    }
  }

  function preview(next: Appearance) {
    setAppearance(next)
    onAppearance(next)
  }

  function cancel() {
    if (settings) onAppearance({ language: settings.language, opacity: settings.opacity })
    onClose()
  }

  return <dialog ref={dialog} className="add-dialog queue-settings" aria-labelledby="queue-title" onCancel={event => {
    event.preventDefault()
    if (!saving) cancel()
  }}>
    <h2 id="queue-title">{t('Настройки')}</h2>
    <form onSubmit={event => { event.preventDefault(); void save() }}>
      <fieldset disabled={!settings || saving}>
        <legend>{t('Оформление')}</legend>
        <label htmlFor="appearance-language">{t('Язык')}</label>
        <select id="appearance-language" value={appearance.language}
          onChange={event => preview({ ...appearance, language: event.target.value as Language })}>
          <option value="ru" lang="ru">Русский</option><option value="en" lang="en">English</option>
        </select>
        <label htmlFor="appearance-opacity">{t('Непрозрачность')} · {Math.round(appearance.opacity * 100)}%</label>
        <input id="appearance-opacity" type="range" min="0" max="100" step="1" value={Math.round(appearance.opacity * 100)}
          onChange={event => preview({ ...appearance, opacity: event.target.valueAsNumber / 100 })} />
      </fieldset>
      <fieldset disabled={!settings || saving}>
        <legend>{t('Параллельные загрузки')}</legend>
        <label htmlFor="max-active-downloads">{t('Одновременных загрузок')}</label>
        <input id="max-active-downloads" type="number" min="1" max="4294967295" step="1" required
          value={fields.maxActiveDownloads} onChange={event => setFields({ ...fields, maxActiveDownloads: event.target.value })} />
      </fieldset>
      <fieldset disabled={!settings || saving}>
        <legend>{t('Общие ограничения скорости')}</legend>
        <label htmlFor="download-limit-kib">{t('Загрузка, КиБ/с')}</label>
        <input id="download-limit-kib" type="number" min="0" step="any" required aria-describedby="speed-hint"
          value={fields.downloadLimitKib} onChange={event => setFields({ ...fields, downloadLimitKib: event.target.value })} />
        <label htmlFor="upload-limit-kib">{t('Отдача, КиБ/с')}</label>
        <input id="upload-limit-kib" type="number" min="0" step="any" required aria-describedby="speed-hint"
          value={fields.uploadLimitKib} onChange={event => setFields({ ...fields, uploadLimitKib: event.target.value })} />
        <p id="speed-hint">{t('0 снимает ограничение. Минимальная скорость с ограничением — 16 КиБ/с.')}</p>
      </fieldset>
      <fieldset disabled={!settings || saving}>
        <legend>{t('Работа в фоне')}</legend>
        <label htmlFor="autostart">{t('Запускать Frost в трее при входе в Windows')}</label>
        <input id="autostart" type="checkbox" checked={fields.autostart ?? false}
          onChange={event => setFields({ ...fields, autostart: event.target.checked })} />
        <label htmlFor="notifications">{t('Уведомлять о завершении загрузки')}</label>
        <input id="notifications" type="checkbox" checked={fields.notifications ?? false}
          onChange={event => setFields({ ...fields, notifications: event.target.checked })} />
      </fieldset>
      {error && <p className="error" role="alert">{t(error)}</p>}
      <div className="dialog-actions">
        <button type="button" className="secondary" disabled={saving} onClick={cancel}>{t('Отмена')}</button>
        <button id="save-queue-settings" type="submit" className="add" disabled={!settings || saving}>{t('Сохранить')}</button>
      </div>
    </form>
  </dialog>
}
