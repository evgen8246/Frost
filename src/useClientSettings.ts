import { invoke } from './ipc'
import { useCallback, useEffect, useRef, useState } from 'react'
import { defaultAppearance, type Appearance } from './locale'
import type { Settings } from './queueSettings'
import { initialTheme, type Theme } from './useWindowAppearance'

export function useClientSettings(setError: (message: string) => void) {
  const [appearance, setAppearance] = useState<Appearance>(defaultAppearance)
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const [settingsSnapshot, setSettingsSnapshot] = useState<Settings | null>(null)
  const themeTouched = useRef(false)

  const refreshSettingsSnapshot = useCallback(async () => {
    try {
      const settings = await invoke('get_settings')
      setSettingsSnapshot(settings)
      setAppearance({ language: settings.language, opacity: settings.opacity })
      if (!themeTouched.current && (settings.theme === 'light' || settings.theme === 'dark')) {
        setTheme(settings.theme)
      }
    } catch {
      setError('Не удалось загрузить настройки.')
    }
  }, [setError])

  useEffect(() => {
    void refreshSettingsSnapshot()
  }, [refreshSettingsSnapshot])

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    themeTouched.current = true
    setTheme(next)
    void invoke('set_theme', { theme: next }).catch(() => {
      setError('Не удалось сохранить тему оформления.')
    })
  }

  return { appearance, setAppearance, theme, toggleTheme, settingsSnapshot, refreshSettingsSnapshot }
}
