import { errorMessage, invoke } from './ipc'
import { retryDelay, subscribeToEvent } from './eventSubscription'
import type { TorrentSource } from './torrentPreview'

export function nextPendingSource(queue: string[], error: string): TorrentSource | null {
  if (error || !queue.length) return null
  const value = queue[0]
  return { kind: /^magnet:\?/i.test(value) ? 'magnet' : 'file', value }
}

export function subscribeToSources(receive: (sources: string[]) => void, setSourceError: (message: string) => void) {
  let active = true
  let connected = false
  let draining = false
  let signaled = false
  let retry: ReturnType<typeof setTimeout> | undefined
  let failures = 0

  async function drain() {
    if (!active) return
    clearTimeout(retry)
    signaled = true
    if (draining) return
    draining = true
    try {
      while (active && signaled) {
        signaled = false
        const batch = await invoke('take_pending_sources')
        if (!active) return
        if (connected) setSourceError('')
        failures = 0
        if (batch.length) receive(batch)
      }
    } catch (error) {
      if (active) {
        failures++
        if (failures === 1) setSourceError(errorMessage(error, 'Не удалось получить внешние источники.'))
        retry = setTimeout(drain, retryDelay(failures))
      }
    } finally {
      draining = false
      if (active && signaled) void drain()
    }
  }

  const unsubscribe = subscribeToEvent('frost://sources-changed', drain, () => {
    setSourceError('Не удалось подключить внешние источники.')
    void drain()
  }, () => {
    connected = true
    void drain()
  })

  return () => {
    active = false
    clearTimeout(retry)
    unsubscribe()
  }
}
