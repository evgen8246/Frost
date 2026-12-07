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

export function selectedFiles(files: TorrentFile[], indices: readonly number[]) {
  const selection = new Set(indices)
  return files.filter(file => selection.has(file.index))
}
