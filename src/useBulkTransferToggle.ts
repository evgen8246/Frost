import { invoke } from '@tauri-apps/api/core'
import { useState } from 'react'
import { availableTransferToggle, type Torrent } from './transfers'

type TransferTarget = Pick<Torrent, 'id' | 'status'>

export async function toggleTransfers(torrents: readonly TransferTarget[], pause: boolean) {
  const action = pause ? 'pause' : 'resume'
  const ids = torrents
    .filter(torrent => availableTransferToggle(torrent.status) === action)
    .map(torrent => torrent.id)
  if (ids.length) await invoke('set_torrents_paused', { ids, pause })
}

export function useBulkTransferToggle(torrents: Torrent[], setError: (message: string) => void) {
  const [bulkBusy, setBulkBusy] = useState(false)
  const hasPausable = torrents.some(torrent => availableTransferToggle(torrent.status) === 'pause')
  const canToggle = hasPausable || torrents.some(torrent => availableTransferToggle(torrent.status) === 'resume')

  async function togglePauseAll() {
    if (bulkBusy || !canToggle) return
    setBulkBusy(true)
    setError('')
    try {
      await toggleTransfers(torrents, hasPausable)
    } catch (cause) {
      setError(typeof cause === 'string' ? cause : 'Не удалось выполнить действие.')
    } finally {
      setBulkBusy(false)
    }
  }

  return { hasPausable, bulkDisabled: bulkBusy || !canToggle, togglePauseAll }
}
