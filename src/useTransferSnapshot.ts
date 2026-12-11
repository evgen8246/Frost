import { listen } from '@tauri-apps/api/event'
import { useEffect, useEffectEvent, useReducer, useState } from 'react'
import { applySnapshot, initialTransferState, type TransferSnapshot } from './transferSnapshot'

export function useTransferSnapshot(onFirstTorrent: (id: string) => void) {
  const [snapshot, updateTransfers] = useReducer(applySnapshot, undefined, initialTransferState)
  const [libraryError, setLibraryError] = useState(false)
  const selectFirst = useEffectEvent(onFirstTorrent)

  useEffect(() => {
    let active = true
    const subscription = listen<TransferSnapshot>('frost://snapshot', ({ payload }) => {
      if (!active) return
      updateTransfers(payload)
      const firstId = payload.torrents[0]?.id
      if (firstId) selectFirst(firstId)
    }).catch(() => {
      if (active) setLibraryError(true)
    })
    return () => {
      active = false
      void subscription.then(unlisten => unlisten?.())
    }
  }, [])

  return { ...snapshot, libraryError }
}
