import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import type { TransferSnapshot } from './transferSnapshot'

export function subscribeToSnapshots(
  receive: (snapshot: TransferSnapshot) => void,
  onError: () => void,
) {
  let active = true
  let receivedEvent = false
  const subscription = listen<TransferSnapshot>('frost://snapshot', ({ payload }) => {
    if (!active) return
    receivedEvent = true
    receive(payload)
  }).then(unlisten => {
    // The first periodic event may have fired before the WebView loaded.
    // Never replace a live update with a slower startup response.
    if (active && !receivedEvent) {
      void invoke<TransferSnapshot | null>('initial_snapshot').then(snapshot => {
        if (active && !receivedEvent && snapshot) receive(snapshot)
      }).catch(() => {
        // A busy library or failed initial read still has the regular update stream.
      })
    }
    return unlisten
  }, () => {
    if (active) onError()
  })

  return () => {
    active = false
    void subscription.then(unlisten => unlisten?.())
  }
}
