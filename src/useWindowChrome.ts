import { getCurrentWindow } from '@tauri-apps/api/window'
import { useEffect } from 'react'
import { runWindowAction, type WindowAction } from './windowActions'

export function useWindowChrome(setError: (message: string) => void) {
  useEffect(() => {
    if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) return
    let active = true
    const appWindow = getCurrentWindow()
    const syncMaximized = () => {
      void appWindow.isMaximized().then(maximized => {
        if (active) document.documentElement.dataset.maximized = String(maximized)
      }).catch(() => {})
    }
    syncMaximized()
    const unlisten = appWindow.onResized(syncMaximized)
    return () => {
      active = false
      void unlisten.then(fn => fn()).catch(() => {})
    }
  }, [])

  async function control(action: WindowAction) {
    setError('')
    const message = await runWindowAction(getCurrentWindow(), action)
    if (message) setError(message)
  }

  return control
}
