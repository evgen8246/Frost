import type { Torrent } from './transfers'

type SessionStats = {
  downloadBps: number
  uploadBps: number
  downloadedBytes: number
  uploadedBytes: number
  activeDownloads: number
}

export type TransferSnapshot = { torrents: Torrent[]; stats: SessionStats }
type History = { down: readonly number[]; up: readonly number[] }

const historyLength = 40
const silentSeries = Object.freeze(Array<number>(historyLength).fill(0))

export function initialTransferState() {
  return {
    torrents: [] as Torrent[],
    stats: null as SessionStats | null,
    globalDownHistory: Array<number>(30).fill(0),
    globalUpHistory: Array<number>(30).fill(0),
    torrentHistories: {} as Record<string, History>,
  }
}

function appendSample(series: readonly number[], value: number, limit: number) {
  const size = Math.min(series.length + 1, limit)
  const offset = series.length + 1 - size
  const next = new Array<number>(size)
  for (let i = 0; i < size - 1; i++) next[i] = series[i + offset]
  next[size - 1] = value
  return next
}

function updateSeries(series: readonly number[] | undefined, value: number) {
  if (!series) return [value, value]
  if (value === 0 && series === silentSeries) return series
  const next = appendSample(series, value, historyLength)
  // Share only full silent charts. Earlier samples must scroll off at the normal rate.
  if (value === 0 && next.length === historyLength && next.every(sample => sample === 0)) {
    return silentSeries
  }
  return next
}

export function applySnapshot(previous: ReturnType<typeof initialTransferState>, snapshot: TransferSnapshot) {
  const torrentHistories: Record<string, History> = {}
  for (const torrent of snapshot.torrents) {
    const history = previous.torrentHistories[torrent.id]
    const down = updateSeries(history?.down, torrent.downloadBps)
    const up = updateSeries(history?.up, torrent.uploadBps)
    torrentHistories[torrent.id] = history?.down === down && history.up === up ? history : { down, up }
  }
  return {
    ...snapshot,
    torrentHistories,
    globalDownHistory: appendSample(previous.globalDownHistory, snapshot.stats.downloadBps, 60),
    globalUpHistory: appendSample(previous.globalUpHistory, snapshot.stats.uploadBps, 60),
  }
}
