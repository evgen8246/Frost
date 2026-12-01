import { beforeEach, expect, it, vi } from 'vitest'
import { invoke } from '@tauri-apps/api/core'
import { saveQueueSettings, type Settings } from '../../src/queueSettings'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))
beforeEach(() => vi.resetAllMocks())

const settings: Settings = {
  downloadDir: 'D:/Torrents', language: 'ru', opacity: 0.9, autostart: true, notifications: false,
  maxActiveDownloads: 3, downloadLimitBps: 0, uploadLimitBps: 65_536,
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
