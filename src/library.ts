import { progressPercent, type Torrent } from './transfers'

export type LibraryFilter = 'all' | 'completed' | Torrent['status']
export type LibrarySort = 'queue' | 'downloadBps' | 'uploadBps' | 'totalBytes' | 'progress'

export function libraryCounts(torrents: readonly Torrent[]): Record<LibraryFilter, number> {
  const counts = { all: torrents.length, completed: 0, downloading: 0, seeding: 0, paused: 0, queued: 0, checking: 0, error: 0 }
  for (const torrent of torrents) {
    counts[torrent.status]++
    if (progressPercent(torrent) === 100) counts.completed++
  }
  return counts
}

export function selectedTorrent(visible: readonly Torrent[], selectedId: string | null) {
  return visible.find(torrent => torrent.id === selectedId)
}

function sortValue(torrent: Torrent, sort: Exclude<LibrarySort, 'queue'>) {
  if (sort === 'progress') {
    if (progressPercent(torrent) === 100) return 1
    return torrent.totalBytes > 0 ? Math.min(1 - Number.EPSILON, torrent.downloadedBytes / torrent.totalBytes) : 0
  }
  return torrent[sort]
}

export function visibleTorrents(torrents: Torrent[], search: string, filter: LibraryFilter, sort: LibrarySort, ascending: boolean) {
  const query = search.trim().toLocaleLowerCase()
  const rows = torrents.filter(torrent => {
    if (!torrent.name.toLocaleLowerCase().includes(query)) return false
    if (filter === 'completed') return progressPercent(torrent) === 100
    return filter === 'all' || torrent.status === filter
  })
  if (sort === 'queue') return rows
  return rows.sort((a, b) => {
    const difference = sortValue(a, sort) - sortValue(b, sort)
    return (ascending ? difference : -difference)
  })
}
