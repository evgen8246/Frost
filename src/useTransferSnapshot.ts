import { subscribeToSnapshots } from './snapshotSubscription'
import { useEffect, useEffectEvent, useReducer, useState } from 'react'
import { applySnapshot, initialTransferState } from './transferSnapshot'

export function useTransferSnapshot(onFirstTorrent: (id: string) => void) {
  const [snapshot, updateTransfers] = useReducer(applySnapshot, undefined, initialTransferState)
  const [libraryError, setLibraryError] = useState(false)
  const selectFirst = useEffectEvent(onFirstTorrent)

  useEffect(() => subscribeToSnapshots(payload => {
    setLibraryError(false)
    updateTransfers(payload)
    const firstId = payload.torrents[0]?.id
    if (firstId) selectFirst(firstId)
  }, () => setLibraryError(true)), [])

  return { ...snapshot, libraryError }
}
