/// <reference types="vite/client" />
import { createRoot } from 'react-dom/client'
import type { ReactNode } from 'react'
import './styles.css'

export async function mount(view: ReactNode) {
  if (import.meta.env.DEV && !('__TAURI_INTERNALS__' in window)) {
    await import('./previewMock')
  }
  createRoot(document.getElementById('root')!).render(view)
}
