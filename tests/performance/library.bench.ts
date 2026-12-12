import { bench } from 'vitest'
import { visibleTorrents } from '../../src/library'
import { applySnapshot, initialTransferState } from '../../src/transferSnapshot'
import type { Torrent } from '../../src/transfers'

// Run with npx vitest bench --run tests/performance/library.bench.ts.
// Measures chart history and the default queue view, excluding IPC, React and the network.
for (const active of [10, 1000]) {
  const torrents = Array.from({ length: 1000 }, (_, i): Torrent => ({
    id: i.toString(16).padStart(40, '0'),
    name: `Файл ${i}.iso`,
    status: i < active ? 'downloading' : 'paused',
    totalBytes: 1000000, downloadedBytes: 500000, downloadBps: 0, uploadBps: 0,
    peers: null, seeds: null, etaSeconds: null, ratio: null, queuePosition: i, error: null,
  }))
  const stats = { downloadBps: 0, uploadBps: 0, downloadedBytes: 0, uploadedBytes: 0, activeDownloads: active }
  let state = initialTransferState()
  let tick = 0

  function update() {
    tick++
    for (let i = 0; i < active; i++) {
      torrents[i].downloadBps = tick + i
      torrents[i].uploadBps = tick * 2 + i
    }
    state = applySnapshot(state, { torrents, stats })
    visibleTorrents(state.torrents, '', 'all', 'queue', false)
  }

  for (let i = 0; i < 75; i++) update()
  bench(`1000 torrents, ${active} active`, update, { time: 1000 })
}
