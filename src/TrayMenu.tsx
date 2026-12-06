import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { AppWindow, Pause, Play, Plus, Power, Settings } from 'lucide-react'
import { useEffect, useState } from 'react'
import { attachLiquidGlassPointerTracking } from './liquidGlass'
import { defaultAppearance, Language, translate } from './locale'
import { ACCENTS, loadUiPrefs } from './uiPrefs'

interface TraySyncPayload {
  language?: string
  theme?: string
  opacity?: number
}

function applyAppearance(theme: string, opacity: number) {
  const root = document.documentElement
  root.dataset.theme = theme === 'light' ? 'light' : 'dark'
  root.style.setProperty('--frost-opacity', String(opacity))
  const prefs = loadUiPrefs()
  const [a1, a2] = ACCENTS[prefs.accent] ?? ACCENTS[0]
  root.style.setProperty('--a', a1)
  root.style.setProperty('--a2', a2)
}

export function TrayMenu() {
  const [language, setLanguage] = useState<Language>(defaultAppearance.language)

  useEffect(() => attachLiquidGlassPointerTracking(document), [])

  useEffect(() => {
    let active = true
    const syncInitialTheme = () => {
      try {
        const storedTheme = localStorage.getItem('frost-theme') === 'light' ? 'light' : 'dark'
        applyAppearance(storedTheme, 1)
      } catch {
        applyAppearance('dark', 1)
      }
    }
    syncInitialTheme()

    void invoke<{ language?: string; theme?: string; opacity?: number }>('get_settings')
      .then(settings => {
        if (!active) return
        setLanguage(settings.language === 'en' ? 'en' : 'ru')
        const theme = settings.theme === 'light' || settings.theme === 'dark'
          ? settings.theme
          : (localStorage.getItem('frost-theme') === 'light' ? 'light' : 'dark')
        applyAppearance(theme, settings.opacity ?? 1)
      })
      .catch(() => {})

    const unlisten = listen<TraySyncPayload>('frost://tray-sync', ({ payload }) => {
      if (!active) return
      if (payload.language === 'en' || payload.language === 'ru') setLanguage(payload.language)
      const theme = payload.theme === 'light' || payload.theme === 'dark'
        ? payload.theme
        : (localStorage.getItem('frost-theme') === 'light' ? 'light' : 'dark')
      applyAppearance(theme, payload.opacity ?? 1)
    })

    const onStorage = () => {
      try {
        const storedTheme = localStorage.getItem('frost-theme') === 'light' ? 'light' : 'dark'
        const curOpacity = Number(getComputedStyle(document.documentElement).getPropertyValue('--frost-opacity')) || 1
        applyAppearance(storedTheme, curOpacity)
      } catch {
        // ignore
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        void getCurrentWindow().hide()
      }
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      active = false
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('keydown', onKeyDown)
      void unlisten.then(fn => fn()).catch(() => {})
    }
  }, [])

  const t = (text: string) => translate(language, text)
  const trigger = (action: string) => {
    void invoke('tray_menu_action', { action })
  }

  return (
    <>
      <div
        className="blob"
        style={{ width: 170, height: 170, left: -55, top: -60, background: 'var(--b1)' }}
        aria-hidden="true"
      />
      <div
        className="blob"
        style={{ width: 150, height: 150, right: -45, bottom: -55, background: 'var(--b2)' }}
        aria-hidden="true"
      />
      <nav className="tray-shell" role="menu" aria-label="Frost Tray">
        <button type="button" className="tray-item" role="menuitem" onClick={() => trigger('open')}>
          <AppWindow size={15} aria-hidden="true" />
          <span>{t('Открыть Frost')}</span>
        </button>
        <button type="button" className="tray-item" role="menuitem" onClick={() => trigger('add')}>
          <Plus size={15} aria-hidden="true" />
          <span>{t('Добавить торрент')}</span>
        </button>
        <div className="tray-sep" role="separator" />
        <button type="button" className="tray-item" role="menuitem" onClick={() => trigger('pause')}>
          <Pause size={15} aria-hidden="true" />
          <span>{t('Приостановить все')}</span>
        </button>
        <button type="button" className="tray-item" role="menuitem" onClick={() => trigger('resume')}>
          <Play size={15} aria-hidden="true" />
          <span>{t('Возобновить все')}</span>
        </button>
        <div className="tray-sep" role="separator" />
        <button type="button" className="tray-item" role="menuitem" onClick={() => trigger('settings')}>
          <Settings size={15} aria-hidden="true" />
          <span>{t('Настройки')}</span>
        </button>
        <button type="button" className="tray-item danger" role="menuitem" onClick={() => trigger('quit')}>
          <Power size={15} aria-hidden="true" />
          <span>{t('Выйти из приложения')}</span>
        </button>
      </nav>
    </>
  )
}
