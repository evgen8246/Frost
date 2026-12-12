import { describe, expect, it } from 'vitest'
import { adjacentQueuePosition, availableTransferToggle, fileProgressPercent, queueLength, formatBytes, formatEta, progressPercent, transferDisplayStatus, transferRequest } from '../../src/transfers'

describe('transfer display', () => {
  it('distinguishes an unknown ETA from zero and displays hours', () => {
    expect(formatEta(null)).toBe('—')
    expect(formatEta(0)).toBe('0 с')
    expect(formatEta(65)).toBe('1 мин 5 с')
    expect(formatEta(3660)).toBe('1 ч 1 мин')
  })
  it('keeps downloaded files on ordinary removal and deletes only on the confirmed action', () => {
    expect(transferRequest('remove', 'abc')).toEqual({command: 'remove_torrent', args: {id: 'abc', deleteFiles: false}})
    expect(transferRequest('deleteConfirmed', 'abc')).toEqual({command: 'remove_torrent', args: {id: 'abc', deleteFiles: true}})
  })

  it('sends the selected infohash for a recheck', () => {
    expect(transferRequest('recheck', 'abc')).toEqual({command: 'recheck_torrent', args: {id: 'abc'}})
  })

  it('converts real byte counts to binary units', () => {
    expect(formatBytes(999)).toBe('999 Б')
    expect(formatBytes(1024)).toBe('1 КиБ')
    expect(formatBytes(1536)).toBe('1,5 КиБ')
  })

  it('shows partial progress and waits for confirmation from the engine', () => {
    expect(progressPercent({ downloadedBytes: 5, totalBytes: 10, status: 'downloading' })).toBe(50)
    expect(progressPercent({ downloadedBytes: 10, totalBytes: 10, status: 'checking' })).toBe(99)
    expect(progressPercent({ downloadedBytes: 10, totalBytes: 10, status: 'seeding' })).toBe(100)
  })

  it('shows no progress before file sizes are known', () => {
    expect(progressPercent({ downloadedBytes: 0, totalBytes: 0, status: 'checking' })).toBe(0)
  })

  it('preserves complete progress when a seed is paused', () => {
    expect(progressPercent({ downloadedBytes: 10, totalBytes: 10, status: 'paused' })).toBe(100)
    expect(progressPercent({ downloadedBytes: 6, totalBytes: 10, status: 'paused' })).toBe(60)
  })

  it('computes per-file progress percentages without exceeding 100%', () => {
    expect(fileProgressPercent(0, 100)).toBe(0)
    expect(fileProgressPercent(45, 100)).toBe(45)
    expect(fileProgressPercent(999, 1000)).toBe(99)
    expect(fileProgressPercent(100, 100)).toBe(100)
    expect(fileProgressPercent(120, 100)).toBe(100)
    expect(fileProgressPercent(0, 0)).toBe(100)
  })

  it('offers pause or resume only for suitable engine states', () => {
    expect(availableTransferToggle('downloading')).toBe('pause')
    expect(availableTransferToggle('seeding')).toBe('pause')
    expect(availableTransferToggle('paused')).toBe('resume')
    expect(availableTransferToggle('checking')).toBeNull()
    expect(availableTransferToggle('queued')).toBe('pause')
    expect(availableTransferToggle('error')).toBeNull()
  })

  it('moves one position within queue bounds and disables moves at the edges', () => {
    expect(adjacentQueuePosition(1, 'up', 3)).toBe(0)
    expect(adjacentQueuePosition(1, 'down', 3)).toBe(2)
    expect(adjacentQueuePosition(0, 'up', 3)).toBeNull()
    expect(adjacentQueuePosition(2, 'down', 3)).toBeNull()
    expect(adjacentQueuePosition(0, 'down', 1)).toBeNull()
    expect(adjacentQueuePosition(5, 'up', 5)).toBeNull()
  })

  it('offers no queue moves for torrents outside the queue', () => {
    expect(adjacentQueuePosition(null, 'up', 3)).toBeNull()
    expect(adjacentQueuePosition(null, 'down', 3)).toBeNull()
  })

  it('counts only torrents that are in the queue, not the whole library', () => {
    const rows = [{ queuePosition: 0 }, { queuePosition: 1 }, { queuePosition: null }, { queuePosition: null }]
    expect(queueLength(rows)).toBe(2)
    // The last queued torrent cannot move down even though seeding rows follow it.
    expect(adjacentQueuePosition(1, 'down', queueLength(rows))).toBeNull()
    expect(adjacentQueuePosition(1, 'up', queueLength(rows))).toBe(0)
  })
})

it('uses the same completion and pause states in the list and inspector', () => {
  expect(transferDisplayStatus('paused', 99)).toBe('paused')
  expect(transferDisplayStatus('paused', 100)).toBe('done')
  expect(transferDisplayStatus('seeding', 100)).toBe('seed')
  expect(transferDisplayStatus('error', 100)).toBe('error')
  expect(transferDisplayStatus('downloading', 50)).toBe('down')
})
