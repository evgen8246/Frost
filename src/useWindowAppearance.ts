import { useEffect } from 'react'
import { attachLiquidGlassPointerTracking } from './liquidGlass'
import type { Appearance } from './locale'
import { ACCENTS, hexToRgbTuple, type UiPrefs } from './uiPrefs'

export type Theme = 'light' | 'dark'
const themeKey = 'frost-theme'

export function initialTheme(): Theme {
  try {
    if (localStorage.getItem(themeKey) === 'light') return 'light'
  } catch {
    // The window can still use the default theme if storage is unavailable.
  }
  return 'dark'
}

export function useWindowAppearance(appearance: Appearance, theme: Theme, uiPrefs: UiPrefs, mobileInspectorOpen: boolean) {
  const { language } = appearance
  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.style.setProperty('--frost-opacity', String(appearance.opacity))
  }, [language, appearance.opacity])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(themeKey, theme)
    } catch {
      // A theme change still applies to the open window.
    }
  }, [theme])

  useEffect(() => {
    const [a1, a2] = ACCENTS[uiPrefs.accent] ?? ACCENTS[0]
    const root = document.documentElement
    const glass = theme === 'light' ? uiPrefs.glassLight : uiPrefs.glassDark
    root.style.setProperty('--a', uiPrefs.glassOnly ? glass.accent1 : a1)
    root.style.setProperty('--a2', uiPrefs.glassOnly ? glass.accent2 : a2)

    if (uiPrefs.glassOnly) {
      root.style.setProperty('--glass-blur', `${glass.blur}px`)
      root.style.setProperty('--glass-win-bg', `rgba(${hexToRgbTuple(glass.winTint)}, ${(glass.winOpacity / 100).toFixed(2)})`)
      root.style.setProperty('--glass-panel-bg', `rgba(${hexToRgbTuple(glass.panelTint)}, ${(glass.panelOpacity / 100).toFixed(2)})`)
      root.style.setProperty('--glass-border', `rgba(255, 255, 255, ${(glass.borderOpacity / 100).toFixed(2)})`)
      root.style.setProperty('--glass-panel-border', `rgba(255, 255, 255, ${Math.min(1, glass.borderOpacity / 100 + 0.04).toFixed(2)})`)
      root.style.setProperty('--glass-radius', `${glass.radius}px`)
      root.style.setProperty('--glass-grain', `${(glass.grain / 100).toFixed(3)}`)
    } else {
      for (const prop of ['--glass-blur', '--glass-win-bg', '--glass-panel-bg', '--glass-border', '--glass-panel-border', '--glass-radius', '--glass-grain']) {
        root.style.removeProperty(prop)
      }
    }

    const body = document.body
    body.classList.toggle('compact', uiPrefs.compact)
    body.classList.toggle('rail', uiPrefs.rail)
    body.classList.toggle('no-snow', !uiPrefs.snow)
    body.classList.toggle('glass-only', uiPrefs.glassOnly)
    body.classList.toggle('no-tags', uiPrefs.hideTags)
    body.classList.toggle('no-itags', uiPrefs.hideInspectorTags)
    body.classList.toggle('no-tr', uiPrefs.hideTraffic)
    body.classList.toggle('no-lim', uiPrefs.hideLimit)
    body.classList.toggle('insp-open', mobileInspectorOpen)
  }, [uiPrefs, mobileInspectorOpen, theme])

  useEffect(() => attachLiquidGlassPointerTracking(document), [])
}
