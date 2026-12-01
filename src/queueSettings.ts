import { invoke } from '@tauri-apps/api/core'

export interface Settings {
  downloadDir: string
  language: 'ru' | 'en'
  opacity: number
  autostart: boolean
  notifications: boolean
  maxActiveDownloads: number
  downloadLimitBps: number
  uploadLimitBps: number
}

export interface QueueFields {
  maxActiveDownloads: string
  downloadLimitKib: string
  uploadLimitKib: string
}

const maxU32 = 4_294_967_295

function bytesPerSecond(value: string) {
  const bytes = Number(value) * 1024
  if (!value.trim() || !Number.isInteger(bytes) || bytes > maxU32 || (bytes !== 0 && bytes < 16_384)) {
    throw new Error('Введите 0 или скорость от 16 до 4 194 303,9990234375 КиБ/с с точностью до одного байта.')
  }
  return bytes
}

export async function saveQueueSettings(current: Settings, fields: QueueFields) {
  const maxActiveDownloads = Number(fields.maxActiveDownloads)
  if (!Number.isInteger(maxActiveDownloads) || maxActiveDownloads < 1 || maxActiveDownloads > maxU32) {
    throw new Error('Введите целое число одновременных загрузок от 1 до 4 294 967 295.')
  }
  const speeds = {
    downloadLimitBps: bytesPerSecond(fields.downloadLimitKib),
    uploadLimitBps: bytesPerSecond(fields.uploadLimitKib),
  }
  if (maxActiveDownloads !== current.maxActiveDownloads) {
    await invoke('save_settings', { settings: { ...current, ...speeds, maxActiveDownloads } })
  } else if (speeds.downloadLimitBps !== current.downloadLimitBps || speeds.uploadLimitBps !== current.uploadLimitBps) {
    await invoke('set_speed_limits', speeds)
  }
}
