import { beforeEach, expect, it, vi } from 'vitest'
import { invoke } from '@tauri-apps/api/core'
import { toggleTransfers } from '../../src/useBulkTransferToggle'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))
beforeEach(() => vi.resetAllMocks())

const rows = [
  { id: 'a', status: 'downloading' },
  { id: 'b', status: 'paused' },
  { id: 'c', status: 'checking' },
  { id: 'd', status: 'queued' },
  { id: 'e', status: 'error' },
  { id: 'f', status: 'seeding' },
] as const

it('pauses running and queued transfers with one command', async () => {
  await toggleTransfers(rows, true)
  expect(invoke).toHaveBeenCalledExactlyOnceWith('set_torrents_paused', { ids: ['a', 'd', 'f'], pause: true })
})

it('resumes only explicitly paused transfers', async () => {
  await toggleTransfers(rows, false)
  expect(invoke).toHaveBeenCalledExactlyOnceWith('set_torrents_paused', { ids: ['b'], pause: false })
})

it('never sends an empty batch', async () => {
  await toggleTransfers([], true)
  await toggleTransfers([rows[2], rows[4]], false)
  expect(invoke).not.toHaveBeenCalled()
})

it('propagates a queue error without retrying individual rows', async () => {
  vi.mocked(invoke).mockRejectedValueOnce('Торрент не найден.')
  await expect(toggleTransfers(rows, true)).rejects.toBe('Торрент не найден.')
  expect(invoke).toHaveBeenCalledOnce()
})
