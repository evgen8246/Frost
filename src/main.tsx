import { createRoot } from 'react-dom/client'
import { App } from './App'
import { TrayMenu } from './TrayMenu'
import './styles.css'

const isTrayView = new URLSearchParams(window.location.search).get('view') === 'tray'

async function mount() {
  const isDev = Boolean((import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV)
  if (isDev && !('__TAURI_INTERNALS__' in window)) {
    await import('./previewMock')
  }
  createRoot(document.getElementById('root')!).render(isTrayView ? <TrayMenu /> : <App />)
}

void mount()
