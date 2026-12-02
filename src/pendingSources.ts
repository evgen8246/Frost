import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import type { TorrentSource } from './torrentPreview'

export function nextPendingSource(queue: string[], error: string): TorrentSource | null {
  if (error || !queue.length) return null
  const value = queue[0]
  return { kind: /^magnet:\?/i.test(value) ? 'magnet' : 'file', value }
}

export function subscribeToSources(receive: (sources: string[]) => void, onError: (message: string) => void) {
  let active = true
  let draining = false
  let signaled = false
  let unsubscribe: (() => void) | undefined

  async function drain() {
    if (!active) return
    signaled = true
    if (draining) return
    draining = true
    try {
      while (active && signaled) {
        signaled = false
        const batch = await invoke<string[]>('take_pending_sources')
        if (active && batch.length) receive(batch)
      }
    } catch (error) {
      if (active) onError(typeof error === 'string' ? error : 'Не удалось получить внешние источники.')
    } finally {
      draining = false
      if (active && signaled) void drain()
    }
  }

  void listen('frost://sources-changed', drain).then(stop => {
    if (!active) { stop(); return }
    unsubscribe = stop
    void drain()
  }).catch(() => {
    if (active) {
      onError('Не удалось подключить внешние источники.')
      void drain()
    }
  })

  return () => {
    active = false
    unsubscribe?.()
  }
}
