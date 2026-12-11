import type { Torrent } from './transfers'

type SessionStats = {
  downloadBps: number
  uploadBps: number
  downloadedBytes: number
  uploadedBytes: number
  activeDownloads: number
}

export type TransferSnapshot = { torrents: Torrent[]; stats: SessionStats }
type History = { down: number[]; up: number[] }

export function initialTransferState() {
  return {
    torrents: [] as Torrent[],
    stats: null as SessionStats | null,
    globalDownHistory: Array<number>(30).fill(0),
    globalUpHistory: Array<number>(30).fill(0),
    torrentHistories: {} as Record<string, History>,
  }
}

function appendSample(series: number[], value: number, limit: number) {
  const next = series.length >= limit ? series.slice(series.length - limit + 1) : [...series]
  next.push(value)
  return next
}

export function applySnapshot(previous: ReturnType<typeof initialTransferState>, snapshot: TransferSnapshot) {
  const torrentHistories: Record<string, History> = {}
  for (const torrent of snapshot.torrents) {
    const history = previous.torrentHistories[torrent.id]
    torrentHistories[torrent.id] = {
      down: appendSample(history?.down ?? [torrent.downloadBps], torrent.downloadBps, 40),
      up: appendSample(history?.up ?? [torrent.uploadBps], torrent.uploadBps, 40),
    }
  }
  return {
    ...snapshot,
    torrentHistories,
    globalDownHistory: appendSample(previous.globalDownHistory, snapshot.stats.downloadBps, 60),
    globalUpHistory: appendSample(previous.globalUpHistory, snapshot.stats.uploadBps, 60),
  }
}
