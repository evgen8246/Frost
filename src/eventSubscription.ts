import { listen } from '@tauri-apps/api/event'
import type { FrostEvents } from './events'

export function retryDelay(failures: number) {
  return Math.min(750 * 2 ** (failures - 1), 15000)
}

export function subscribeToEvent<K extends keyof FrostEvents>(
  event: K,
  receive: (payload: FrostEvents[K]) => void,
  onError: () => void,
  onReady?: () => void,
) {
  let active = true
  let unlisten: (() => void) | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let failures = 0

  async function connect() {
    try {
      unlisten = await listen<FrostEvents[K]>(event, ({ payload }) => {
        if (active) receive(payload)
      })
    } catch {
      if (!active) return
      failures++
      if (failures === 1) onError()
      timer = setTimeout(connect, retryDelay(failures))
      return
    }
    if (active) onReady?.()
    else unlisten()
  }

  void connect()
  return () => {
    active = false
    clearTimeout(timer)
    unlisten?.()
  }
}
