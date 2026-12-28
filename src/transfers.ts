import type { Language } from './locale'

export interface Torrent {
  id: string
  name: string
  status: 'queued' | 'checking' | 'downloading' | 'seeding' | 'paused' | 'error'
  totalBytes: number
  downloadedBytes: number
  downloadBps: number
  uploadBps: number
  peers: number | null
  seeds: number | null
  etaSeconds: number | null
  ratio: number | null
  /** Place in the download queue; null when the torrent is not in it (seeding, failed, ...). */
  queuePosition: number | null
  error: string | null
}

export function formatEta(seconds: number | null, language: Language = 'ru') {
  if (seconds === null) return '—'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  if (language === 'en') {
    if (hours > 0) return `${hours} h ${minutes} min`
    return minutes > 0 ? `${minutes} min ${seconds % 60} s` : `${seconds} s`
  }
  if (hours > 0) return `${hours} ч ${minutes} мин`
  return minutes > 0 ? `${minutes} мин ${seconds % 60} с` : `${seconds} с`
}

export const statusText: Record<Torrent['status'], string> = {
  queued: 'В очереди',
  checking: 'Проверка файлов',
  downloading: 'Загрузка',
  seeding: 'Раздаётся',
  paused: 'Пауза',
  error: 'Ошибка',
}

export function progressPercent(torrent: Pick<Torrent, 'totalBytes' | 'downloadedBytes' | 'status'>) {
  if (torrent.status === 'seeding') return 100
  if (torrent.totalBytes <= 0) return 0
  if (torrent.status === 'paused' && torrent.downloadedBytes >= torrent.totalBytes) return 100
  return Math.min(99, Math.floor(100 * torrent.downloadedBytes / torrent.totalBytes))
}

export function fileProgressPercent(downloadedBytes: number, sizeBytes: number) {
  if (sizeBytes <= 0) return 100
  if (downloadedBytes >= sizeBytes) return 100
  return Math.max(0, Math.min(99, Math.floor(100 * downloadedBytes / sizeBytes)))
}

export function availableTransferToggle(status: Torrent['status']) {
  if (status === 'paused') return 'resume'
  if (status === 'downloading' || status === 'seeding' || status === 'queued') return 'pause'
  return null
}

export function queueLength(torrents: readonly Pick<Torrent, 'queuePosition'>[]) {
  return torrents.filter(torrent => torrent.queuePosition !== null).length
}

export function adjacentQueuePosition(current: number | null, direction: 'up' | 'down', length: number) {
  if (current === null) return null
  const target = current + (direction === 'up' ? -1 : 1)
  return current >= 0 && current < length && target >= 0 && target < length ? target : null
}

export function transferRequest(action: 'pause' | 'resume' | 'recheck' | 'remove' | 'deleteConfirmed', id: string) {
  if (action === 'remove' || action === 'deleteConfirmed') {
    return { command: 'remove_torrent' as const, args: { id, deleteFiles: action === 'deleteConfirmed' } }
  }
  return { command: `${action}_torrent` as const, args: { id } }
}

const formatters = {
  ru: new Intl.NumberFormat('ru', { maximumFractionDigits: 1 }),
  en: new Intl.NumberFormat('en', { maximumFractionDigits: 1 }),
}
const byteUnits = { ru: ['Б', 'КиБ', 'МиБ', 'ГиБ', 'ТиБ'], en: ['B', 'KiB', 'MiB', 'GiB', 'TiB'] }

export function formatBytes(bytes: number, language: Language = 'ru') {
  const units = byteUnits[language]
  let unit = 0
  while (bytes >= 1024 && unit < units.length - 1) {
    bytes /= 1024
    unit += 1
  }
  return `${formatters[language].format(bytes)} ${units[unit]}`
}

export function transferDisplayStatus(status: Torrent['status'], percent: number) {
  if (status === 'seeding') return 'seed'
  if (status === 'paused') return percent >= 100 ? 'done' : 'paused'
  if (status === 'error') return 'error'
  return 'down'
}
