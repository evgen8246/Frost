import { beforeEach, expect, it, vi } from 'vitest'
import { invoke } from '@tauri-apps/api/core'
import { nextSpeedLimits, saveQueueSettings, type Settings } from '../../src/queueSettings'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))
beforeEach(() => vi.resetAllMocks())

const settings: Settings = {
  downloadDir: 'D:/Torrents', theme: 'dark', language: 'ru', opacity: 0.9, autostart: true, notifications: false,
  maxActiveDownloads: 3, downloadLimitBps: 0, uploadLimitBps: 65_536, autoUpdate: false,
}
const fields = { maxActiveDownloads: '3', downloadLimitKib: '0', uploadLimitKib: '64' }

it('changes just the speed limits and converts KiB/s into exact bytes/s', async () => {
  await saveQueueSettings(settings, { ...fields, downloadLimitKib: '16.5', uploadLimitKib: '0' })
  expect(invoke).toHaveBeenCalledExactlyOnceWith('set_speed_limits', {downloadLimitBps: 16_896, uploadLimitBps: 0})
})

it('persists simultaneous changes together and preserves the other settings', async () => {
  await saveQueueSettings(settings, { ...fields, maxActiveDownloads: '1', downloadLimitKib: '16' })
  expect(invoke).toHaveBeenCalledExactlyOnceWith('save_settings', {
    settings: { ...settings, maxActiveDownloads: 1, downloadLimitBps: 16_384 },
  })
})

it('skips unchanged values', async () => {
  await saveQueueSettings(settings, fields)
  expect(invoke).not.toHaveBeenCalled()
})

it('saves the automatic update preference independently of startup and rate limits', async () => {
  await saveQueueSettings(settings, { ...fields, autoUpdate: true })
  expect(invoke).toHaveBeenCalledExactlyOnceWith('save_settings', { settings: { ...settings, autoUpdate: true } })
})

it('saves both background preferences with queue and appearance changes in one request', async () => {
  await saveQueueSettings(settings, { ...fields, autostart: false, notifications: true, maxActiveDownloads: '4' },
    { language: 'en', opacity: 0.7 })
  expect(invoke).toHaveBeenCalledExactlyOnceWith('save_settings', { settings: {
    ...settings, autostart: false, notifications: true, maxActiveDownloads: 4, language: 'en', opacity: 0.7,
  } })
})

it('only updates the selected background preference', async () => {
  await saveQueueSettings(settings, { ...fields, notifications: true })
  expect(invoke).toHaveBeenCalledExactlyOnceWith('save_settings', { settings: { ...settings, notifications: true } })
})

it('persists language and opacity alongside queue settings in one call', async () => {
  await saveQueueSettings(settings, fields, { language: 'en', opacity: 0 })
  expect(invoke).toHaveBeenCalledExactlyOnceWith('save_settings', { settings: { ...settings, language: 'en', opacity: 0 } })
})

it.each(['', '0.1', '15.9', '-1', 'Infinity', '4194304', '16.00001'])('rejects an unsupported rate %s', async rate => {
  await expect(saveQueueSettings(settings, { ...fields, uploadLimitKib: rate })).rejects.toThrow('скорость')
  expect(invoke).not.toHaveBeenCalled()
})

it.each(['', '0', '-1', '1.5', '4294967296'])('rejects an invalid concurrency limit %s', async limit => {
  await expect(saveQueueSettings(settings, { ...fields, maxActiveDownloads: limit })).rejects.toThrow('число')
  expect(invoke).not.toHaveBeenCalled()
})

it('propagates backend failures to the open dialog', async () => {
  vi.mocked(invoke).mockRejectedValue('Ошибка сохранения')
  await expect(saveQueueSettings(settings, { ...fields, maxActiveDownloads: '2' })).rejects.toEqual('Ошибка сохранения')
})

it.each([
  [0, 65_536],
  [32_768, 0],
  [32_768, 65_536],
])('restores independent speed limits (%i down, %i up)', (downloadLimitBps, uploadLimitBps) => {
  const limits = { downloadLimitBps, uploadLimitBps }
  const off = nextSpeedLimits({ ...settings, ...limits }, { downloadLimitBps: 99_999, uploadLimitBps: 99_999 })
  expect(off?.limits).toEqual({ downloadLimitBps: 0, uploadLimitBps: 0 })
  expect(off?.remembered).toEqual({
    downloadLimitBps: downloadLimitBps || null,
    uploadLimitBps: uploadLimitBps || null,
  })
  const restored = nextSpeedLimits({ ...settings, ...off!.limits }, off!.remembered!)
  expect(restored).toEqual({ limits, remembered: null })
})

it('requires configuration when no limits have been saved', () => {
  expect(nextSpeedLimits({ ...settings, uploadLimitBps: 0 }, {
    downloadLimitBps: null,
    uploadLimitBps: null,
  })).toBeNull()
})

it('keeps the previewed theme when saving language and limits in the same dialog', async () => {
  await saveQueueSettings(settings, { ...fields, downloadLimitKib: '32' }, {
    theme: 'light', language: 'en', opacity: settings.opacity,
  })
  expect(invoke).toHaveBeenCalledExactlyOnceWith('save_settings', {
    settings: { ...settings, theme: 'light', language: 'en', downloadLimitBps: 32768 },
  })
})

it('does not repeat the live theme write when other preferences are unchanged', async () => {
  await saveQueueSettings(settings, fields, { language: 'ru', opacity: settings.opacity, theme: 'light' })
  expect(invoke).not.toHaveBeenCalled()
})
