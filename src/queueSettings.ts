import type { LastSpeedLimits } from './uiPrefs'
import { invoke } from './ipc'
import type { Appearance } from './locale'

export interface Settings {
  downloadDir: string
  language: 'ru' | 'en'
  opacity: number
  theme?: 'dark' | 'light'
  autostart: boolean
  notifications: boolean
  autoUpdate: boolean
  maxActiveDownloads: number
  downloadLimitBps: number
  uploadLimitBps: number
}

export interface QueueFields {
  downloadDir?: string
  maxActiveDownloads: string
  downloadLimitKib: string
  uploadLimitKib: string
  autostart?: boolean
  notifications?: boolean
  autoUpdate?: boolean
}

const maxU32 = 4_294_967_295

function bytesPerSecond(value: string) {
  const bytes = Number(value) * 1024
  if (!value.trim() || !Number.isInteger(bytes) || bytes > maxU32 || (bytes !== 0 && bytes < 16_384)) {
    throw new Error('Введите 0 или скорость от 16 до 4 194 303,9990234375 КиБ/с с точностью до одного байта.')
  }
  return bytes
}

export async function saveQueueSettings(
  current: Settings,
  fields: QueueFields,
  appearance: Appearance & Pick<Settings, 'theme'> = current,
) {
  const maxActiveDownloads = Number(fields.maxActiveDownloads)
  if (!Number.isInteger(maxActiveDownloads) || maxActiveDownloads < 1 || maxActiveDownloads > maxU32) {
    throw new Error('Введите целое число одновременных загрузок от 1 до 4 294 967 295.')
  }
  const speeds = {
    downloadLimitBps: bytesPerSecond(fields.downloadLimitKib),
    uploadLimitBps: bytesPerSecond(fields.uploadLimitKib),
  }
  const downloadDir = fields.downloadDir ?? current.downloadDir
  const autostart = fields.autostart ?? current.autostart
  const notifications = fields.notifications ?? current.notifications
  const autoUpdate = fields.autoUpdate ?? current.autoUpdate
  const { language, opacity, theme = current.theme } = appearance
  // set_theme already persists the live preview. A full save must not restore the opening theme.
  const preferences = { downloadDir, maxActiveDownloads, language, opacity, autostart, notifications, autoUpdate }
  const keys = Object.keys(preferences) as (keyof typeof preferences)[]
  if (keys.some(key => preferences[key] !== current[key])) {
    await invoke('save_settings', { settings: { ...current, ...speeds, ...preferences, theme } })
  } else if (speeds.downloadLimitBps !== current.downloadLimitBps || speeds.uploadLimitBps !== current.uploadLimitBps) {
    await invoke('set_speed_limits', speeds)
  }
}

export function nextSpeedLimits(current: Settings, previous: LastSpeedLimits) {
  const { downloadLimitBps, uploadLimitBps } = current
  if (downloadLimitBps > 0 || uploadLimitBps > 0) {
    return {
      limits: { downloadLimitBps: 0, uploadLimitBps: 0 },
      remembered: {
        downloadLimitBps: downloadLimitBps > 0 ? downloadLimitBps : null,
        uploadLimitBps: uploadLimitBps > 0 ? uploadLimitBps : null,
      },
    }
  }
  const limits = {
    downloadLimitBps: previous.downloadLimitBps ?? 0,
    uploadLimitBps: previous.uploadLimitBps ?? 0,
  }
  if (limits.downloadLimitBps <= 0 && limits.uploadLimitBps <= 0) return null
  return { limits, remembered: null }
}
