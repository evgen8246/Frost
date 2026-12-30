import { Channel } from '@tauri-apps/api/core'
import { create } from 'zustand'
import { errorMessage, invoke } from './ipc'

type UpdateStatus =
  | { phase: 'idle' | 'checking' | 'current' }
  | { phase: 'downloading'; percent: number }
  | { phase: 'ready'; version: string }
  | { phase: 'error'; message: string }

// Downloads outlive the settings dialog. Only its update section subscribes to every percentage.
export const useUpdateStatus = create<UpdateStatus>(() => ({ phase: 'idle' }))

export async function checkForUpdates() {
  const { phase } = useUpdateStatus.getState()
  if (phase === 'checking' || phase === 'downloading' || phase === 'ready') return
  const set = (status: UpdateStatus) => useUpdateStatus.setState(status, true)
  set({ phase: 'checking' })
  let active = true
  try {
    const progress = new Channel<number>(percent => {
      // Only the command result supplies the verified version and enables installation.
      if (active) set({ phase: 'downloading', percent: Math.min(percent, 99) })
    })
    const version = await invoke('check_for_updates', { progress })
    set(version ? { phase: 'ready', version } : { phase: 'current' })
  } catch (cause) {
    set({ phase: 'error', message: errorMessage(cause, 'Не удалось проверить обновления. Попробуйте позже.') })
  } finally {
    active = false
  }
}

export function scheduleUpdates() {
  void checkForUpdates()
  const timer = setInterval(checkForUpdates, 24 * 60 * 60 * 1000)
  return () => clearInterval(timer)
}

export async function installUpdate() {
  await invoke('install_update')
}
