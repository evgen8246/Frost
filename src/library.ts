import { progressPercent, type Torrent } from './transfers'

export type LibraryFilter = 'all' | 'completed' | Torrent['status']
export type LibrarySort = 'queue' | 'name' | 'downloadBps' | 'uploadBps' | 'totalBytes' | 'progress' | 'etaSeconds'

export interface VisibleTorrentsOptions {
  tagId?: string | null
  torrentTags?: Readonly<Record<string, string>>
}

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

function sortValue(torrent: Torrent, sort: Exclude<LibrarySort, 'queue' | 'name'>) {
  if (sort === 'progress') {
    if (progressPercent(torrent) === 100) return 1
    return torrent.totalBytes > 0 ? Math.min(1 - Number.EPSILON, torrent.downloadedBytes / torrent.totalBytes) : 0
  }
  if (sort === 'etaSeconds') {
    return torrent.etaSeconds === null ? Number.POSITIVE_INFINITY : torrent.etaSeconds
  }
  return torrent[sort]
}

export function visibleTorrents(
  torrents: readonly Torrent[],
  search: string,
  filter: LibraryFilter,
  sort: LibrarySort,
  ascending: boolean,
  options?: VisibleTorrentsOptions,
): readonly Torrent[] {
  const query = search.trim().toLocaleLowerCase()
  const activeTagId = options?.tagId ?? null
  const torrentTags = options?.torrentTags
  if (!query && !activeTagId && filter === 'all' && sort === 'queue') return torrents
  const rows = torrents.filter(torrent => {
    if (activeTagId && torrentTags?.[torrent.id] !== activeTagId) return false
    if (query && !torrent.name.toLocaleLowerCase().includes(query)) return false
    if (filter === 'completed') return progressPercent(torrent) === 100
    return filter === 'all' || torrent.status === filter
  })
  if (sort === 'queue') return rows
  return rows.sort((a, b) => {
    if (sort === 'name') {
      const difference = a.name.localeCompare(b.name)
      return ascending ? difference : -difference
    }
    const difference = sortValue(a, sort) - sortValue(b, sort)
    return ascending ? difference : -difference
  })
}
