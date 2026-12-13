import { applySnapshot, initialTransferState } from '../../src/transferSnapshot'
import { describe, expect, it } from 'vitest'
import { libraryCounts, selectedTorrent, visibleTorrents } from '../../src/library'
import { adjacentQueuePosition, queueLength, type Torrent } from '../../src/transfers'

function row(name: string, position: number | null, changes: Partial<Torrent> = {}): Torrent {
  return {
    id: name, name, queuePosition: position, status: 'downloading', totalBytes: 1000, downloadedBytes: 0,
    downloadBps: 0, uploadBps: 0, peers: 0, seeds: null, etaSeconds: null, ratio: null, error: null, ...changes,
  }
}

const torrents = [
  row('Альфа.iso', 0, { downloadBps: 9, downloadedBytes: 501 }),
  row('Бета.iso', 1, { status: 'paused', totalBytes: 90, downloadedBytes: 45 }),
  row('Альфа HD', 2, { status: 'queued', downloadBps: 0, downloadedBytes: 503 }),
  row('Film', null, { status: 'seeding', totalBytes: 200, downloadedBytes: 200, uploadBps: 20 }),
  row('Archive', null, { status: 'paused', totalBytes: 10, downloadedBytes: 10 }),
]
const ids = (rows: readonly Torrent[]) => rows.map(torrent => torrent.id)

describe('library view', () => {
  it('reuses the unfiltered queue without letting sorting or tags change it', () => {
    const queue = Object.freeze([...torrents])
    expect(visibleTorrents(queue, '  ', 'all', 'queue', false)).toBe(queue)
    const tagged = { tagId: 'film', torrentTags: { Film: 'film' } }
    expect(ids(visibleTorrents(queue, '', 'all', 'queue', false, tagged))).toEqual(['Film'])
    expect(visibleTorrents(queue, '', 'all', 'totalBytes', true)).not.toBe(queue)
    expect(ids(queue)).toEqual(ids(torrents))
  })

  it('combines a case-insensitive name match with the selected status and clears both', () => {
    expect(ids(visibleTorrents(torrents, '  АЛьФа ', 'queued', 'queue', false))).toEqual(['Альфа HD'])
    expect(visibleTorrents(torrents, 'Film', 'paused', 'queue', false)).toEqual([])
    expect(ids(visibleTorrents(torrents, '', 'all', 'queue', false))).toEqual(ids(torrents))
  })

  it('includes paused completed files and seeds in the completed filter', () => {
    expect(ids(visibleTorrents(torrents, '', 'completed', 'queue', false))).toEqual(['Film', 'Archive'])
    expect(libraryCounts(torrents)).toEqual({
      all: 5, completed: 2, downloading: 1, seeding: 1, paused: 2, queued: 1, checking: 0, error: 0,
    })
  })

  it('puts only a visible torrent in the inspector', () => {
    expect(selectedTorrent(torrents, 'Film')).toBe(torrents[3])
    expect(selectedTorrent(torrents, 'removed')).toBeUndefined()
    expect(selectedTorrent(visibleTorrents(torrents, 'HD', 'all', 'queue', false), 'Film')).toBeUndefined()
    expect(selectedTorrent([], 'Film')).toBeUndefined()
  })

  it('sorts rates, size and progress numerically and uses queue order for ties', () => {
    const original = ids(torrents)
    expect(ids(visibleTorrents(torrents, '', 'all', 'totalBytes', true))).toEqual(['Archive', 'Бета.iso', 'Film', 'Альфа.iso', 'Альфа HD'])
    expect(ids(visibleTorrents(torrents, '', 'all', 'downloadBps', false))[0]).toBe('Альфа.iso')
    expect(ids(visibleTorrents(torrents, '', 'all', 'uploadBps', false))[0]).toBe('Film')
    expect(ids(visibleTorrents(torrents, '', 'all', 'progress', false))).toEqual(['Film', 'Archive', 'Альфа HD', 'Альфа.iso', 'Бета.iso'])
    expect(ids(torrents)).toEqual(original)
  })

  it('keeps actual queue coordinates when only one search result remains', () => {
    const queueCount = queueLength(torrents)
    const [visible] = visibleTorrents(torrents, 'HD', 'all', 'progress', false)
    expect(queueCount).toBe(3)
    expect(adjacentQueuePosition(visible.queuePosition, 'up', queueCount)).toBe(1)
    expect(adjacentQueuePosition(visible.queuePosition, 'down', queueCount)).toBeNull()
  })

  it('filters by custom tag and sorts by name or ETA without breaking existing sorts', () => {
    const tagged = visibleTorrents(torrents, '', 'all', 'name', true, {
      tagId: 'linux',
      torrentTags: { Archive: 'linux', Film: 'linux' },
    })
    expect(ids(tagged)).toEqual(['Archive', 'Film'])

    const withEta = [
      row('Slow', 0, { etaSeconds: 300 }),
      row('Unknown', 1, { etaSeconds: null }),
      row('Fast', 2, { etaSeconds: 30 }),
    ]
    expect(ids(visibleTorrents(withEta, '', 'all', 'etaSeconds', true))).toEqual(['Fast', 'Slow', 'Unknown'])
  })
})

describe('transfer chart history', () => {
  function sample(speed: number) {
    return {
      torrents: [row('file', 0, { downloadBps: speed, uploadBps: speed * 2 })],
      stats: {
        downloadBps: speed * 3, uploadBps: speed * 4,
        downloadedBytes: 0, uploadedBytes: 0, activeDownloads: 1,
      },
    }
  }

  it('keeps bounded, independent session and torrent samples without changing previous state', () => {
    const first = applySnapshot(initialTransferState(), sample(1))
    let state = first
    for (let i = 2; i <= 70; i++) state = applySnapshot(state, sample(i))
    expect(first.torrentHistories.file.down).toEqual([1, 1])
    expect(state.torrentHistories.file.down).toEqual(Array.from({ length: 40 }, (_, i) => i + 31))
    expect(state.torrentHistories.file.up.at(-1)).toBe(140)
    expect(state.globalDownHistory).toEqual(Array.from({ length: 60 }, (_, i) => (i + 11) * 3))
    expect(state.globalUpHistory.at(-1)).toBe(280)
  })

  it('retains the last nonzero sample until it leaves the 40-point window', () => {
    let state = applySnapshot(initialTransferState(), sample(5))
    for (let i = 0; i < 39; i++) state = applySnapshot(state, sample(0))
    expect(state.torrentHistories.file.down).toEqual([5, ...Array(39).fill(0)])
    const silent = applySnapshot(state, sample(0))
    expect(silent.torrentHistories.file.down).toEqual(Array(40).fill(0))
    expect(applySnapshot(silent, sample(0)).torrentHistories.file).toBe(silent.torrentHistories.file)
  })

  it('resumes one chart without changing the other silent series', () => {
    let state = initialTransferState()
    for (let i = 0; i < 50; i++) state = applySnapshot(state, sample(0))
    const next = sample(0)
    next.torrents[0].uploadBps = 123
    const history = applySnapshot(state, next).torrentHistories.file
    expect(history.down).toBe(state.torrentHistories.file.down)
    expect(history.up.at(-1)).toBe(123)
    expect(state.torrentHistories.file.up.at(-1)).toBe(0)
  })

  it('drops removed torrents and starts a fresh chart on re-add', () => {
    const first = applySnapshot(initialTransferState(), sample(50))
    const empty = applySnapshot(first, { ...sample(0), torrents: [] })
    expect(empty.torrentHistories).toEqual({})
    expect(applySnapshot(empty, sample(0)).torrentHistories.file.down).toEqual([0, 0])
  })
})
