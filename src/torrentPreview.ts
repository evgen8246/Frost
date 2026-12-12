import type { Torrent } from './transfers'

export type TorrentFile = {
  index: number
  path: string
  sizeBytes: number
  downloadedBytes?: number
  selected: boolean
}
export type Preview = { id: string; name: string; files: TorrentFile[] }
export type Details = { torrent: Torrent; files: TorrentFile[]; downloadDir: string }
export type TorrentSource = { kind: 'file' | 'magnet'; value: string }

export function droppedTorrent(paths: string[]) {
  return paths.find(path => /\.torrent$/i.test(path))
}

export function selectedFiles(files: readonly TorrentFile[], indices: ReadonlySet<number>) {
  return files.filter(file => indices.has(file.index))
}

export function setFileSelected(current: Iterable<number>, index: number, selected: boolean) {
  const next = new Set(current)
  if (selected) next.add(index)
  else next.delete(index)
  return next
}
