import { invoke } from './ipc'
import { retryDelay, subscribeToEvent } from './eventSubscription'
import type { TransferSnapshot } from './transferSnapshot'

export function subscribeToSnapshots(
  receive: (snapshot: TransferSnapshot) => void,
  onError: () => void,
) {
  let active = true
  let receivedEvent = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let failures = 0

  async function readInitial() {
    if (!active || receivedEvent) return
    // Unchanged snapshots are suppressed, so a missed first event may be the last.
    const snapshot = await invoke('initial_snapshot').catch(() => null)
    if (!active || receivedEvent) return
    if (snapshot) {
      receive(snapshot)
      return
    }
    failures++
    if (failures === 2) onError()
    timer = setTimeout(readInitial, retryDelay(failures))
  }

  const unsubscribe = subscribeToEvent<TransferSnapshot>('frost://snapshot', payload => {
    receivedEvent = true
    clearTimeout(timer)
    receive(payload)
  }, onError, readInitial)

  return () => {
    active = false
    clearTimeout(timer)
    unsubscribe()
  }
}
