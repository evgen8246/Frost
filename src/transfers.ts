export interface Torrent {
  id: string
  name: string
  status: 'queued' | 'checking' | 'downloading' | 'seeding' | 'paused' | 'error'
  totalBytes: number
  downloadedBytes: number
  downloadBps: number
  uploadBps: number
  peers: number
  seeds: number | null
  etaSeconds: number | null
  ratio: number | null
  queuePosition: number
  error: string | null
}

export function formatEta(seconds: number | null) {
  if (seconds === null) return '—'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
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

export function availableTransferToggle(status: Torrent['status']) {
  if (status === 'paused') return 'resume'
  if (status === 'downloading' || status === 'seeding' || status === 'queued') return 'pause'
  return null
}

export function adjacentQueuePosition(current: number, direction: 'up' | 'down', count: number) {
  const target = current + (direction === 'up' ? -1 : 1)
  return current >= 0 && current < count && target >= 0 && target < count ? target : null
}

export function transferRequest(action: 'pause' | 'resume' | 'recheck' | 'remove' | 'deleteConfirmed', id: string) {
  if (action === 'remove' || action === 'deleteConfirmed') {
    return { command: 'remove_torrent', args: { id, deleteFiles: action === 'deleteConfirmed' } }
  }
  return { command: `${action}_torrent`, args: { id } }
}

const formatter = new Intl.NumberFormat('ru', { maximumFractionDigits: 1 })
const units = ['Б', 'КиБ', 'МиБ', 'ГиБ', 'ТиБ']

export function formatBytes(bytes: number) {
  let unit = 0
  while (bytes >= 1024 && unit < units.length - 1) {
    bytes /= 1024
    unit += 1
  }
  return `${formatter.format(bytes)} ${units[unit]}`
}
