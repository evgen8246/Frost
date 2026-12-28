import { errorMessage, invoke } from './ipc'
import { open } from '@tauri-apps/plugin-dialog'
import { useEffect, useRef, useState } from 'react'
import { defaultAppearance, type Appearance } from './locale'
import { saveQueueSettings, type QueueFields, type Settings } from './queueSettings'
import type { Theme } from './useWindowAppearance'

export function useQueueSettingsDraft({
  theme,
  onAppearance,
  onClose,
}: {
  theme: Theme
  onAppearance: (appearance: Appearance) => void
  onClose: () => void
}) {
  const [appearance, setAppearance] = useState<Appearance>(defaultAppearance)
  const dialog = useRef<HTMLDialogElement>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [fields, setFields] = useState<QueueFields>({
    maxActiveDownloads: '',
    downloadLimitKib: '',
    uploadLimitKib: '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const element = dialog.current!
    let active = true
    element.showModal()
    void invoke('get_settings')
      .then(current => {
        if (!active) return
        setSettings(current)
        setAppearance({ language: current.language, opacity: current.opacity })
        setFields({
          maxActiveDownloads: String(current.maxActiveDownloads),
          downloadLimitKib: String(current.downloadLimitBps / 1024),
          uploadLimitKib: String(current.uploadLimitBps / 1024),
          autostart: current.autostart,
          notifications: current.notifications,
          autoUpdate: current.autoUpdate,
        })
      })
      .catch(cause => {
        if (active) setError(errorMessage(cause, 'Не удалось загрузить настройки очереди.'))
      })
    return () => {
      active = false
      element.close()
    }
  }, [])

  async function chooseDownloadFolder() {
    setError('')
    try {
      const directory = await open({
        directory: true,
        multiple: false,
        defaultPath: fields.downloadDir ?? settings?.downloadDir,
      })
      if (directory) setFields(current => ({ ...current, downloadDir: directory }))
    } catch {
      setError('Не удалось выбрать папку.')
    }
  }

  async function save(afterSave?: () => Promise<void>) {
    if (!settings || saving) return
    setSaving(true)
    setError('')
    try {
      await saveQueueSettings(settings, fields, { ...appearance, theme })
      onAppearance(appearance)
      await afterSave?.()
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : errorMessage(cause, 'Не удалось сохранить настройки очереди.'))
    } finally {
      setSaving(false)
    }
  }

  function previewAppearance(next: Appearance) {
    setAppearance(next)
    onAppearance(next)
  }

  function close() {
    if (settings) void save()
    else onClose()
  }

  return { dialog, settings, appearance, fields, setFields, saving, error, chooseDownloadFolder, save, previewAppearance, close }
}
