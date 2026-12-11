import { invoke } from '@tauri-apps/api/core'
import { useState } from 'react'
import { availableTransferToggle, type Torrent } from './transfers'

export function useBulkTransferToggle(torrents: Torrent[], setError: (message: string) => void) {
  const [bulkBusy, setBulkBusy] = useState(false)

  async function togglePauseAll() {
    if (bulkBusy || torrents.length === 0) return
    const pausable = torrents.filter(torrent => availableTransferToggle(torrent.status) === 'pause')
    const resumable = torrents.filter(torrent => availableTransferToggle(torrent.status) === 'resume')
    const pauseMode = pausable.length > 0
    const batch = pauseMode ? pausable : resumable
    if (batch.length === 0) return

    setBulkBusy(true)
    setError('')
    try {
      await Promise.all(
        batch.map(torrent => invoke(pauseMode ? 'pause_torrent' : 'resume_torrent', { id: torrent.id })),
      )
    } catch (cause) {
      setError(typeof cause === 'string' ? cause : 'Не удалось выполнить действие.')
    } finally {
      setBulkBusy(false)
    }
  }

  return { bulkBusy, togglePauseAll }
}
