import { invoke } from '@tauri-apps/api/core'
import { useState } from 'react'
import { availableTransferToggle, type Torrent } from './transfers'

export function useBulkTransferToggle(torrents: Torrent[], setError: (message: string) => void) {
  const [bulkBusy, setBulkBusy] = useState(false)

  const hasPausable = torrents.some(torrent => availableTransferToggle(torrent.status) === 'pause')

  async function togglePauseAll() {
    if (bulkBusy || torrents.length === 0) return
    const action = hasPausable ? 'pause' : 'resume'
    const batch = torrents.filter(torrent => availableTransferToggle(torrent.status) === action)
    if (batch.length === 0) return

    setBulkBusy(true)
    setError('')
    try {
      await Promise.all(
        batch.map(torrent => invoke(hasPausable ? 'pause_torrent' : 'resume_torrent', { id: torrent.id })),
      )
    } catch (cause) {
      setError(typeof cause === 'string' ? cause : 'Не удалось выполнить действие.')
    } finally {
      setBulkBusy(false)
    }
  }

  return { hasPausable, bulkBusy, togglePauseAll }
}
