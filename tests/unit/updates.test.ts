import { afterEach, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { invoke, type Channel } from '@tauri-apps/api/core'
import { checkForUpdates, installUpdate, scheduleUpdates, useUpdateStatus } from '../../src/updates'
import { UpdateSettings } from '../../src/UpdateSettings'

// Render each current store snapshot without a browser or a running update server.
vi.mock('../../src/updates', async importOriginal => {
  const updates = await importOriginal<typeof import('../../src/updates')>()
  const useUpdateStatus = Object.assign(() => updates.useUpdateStatus.getState(), updates.useUpdateStatus)
  return { ...updates, useUpdateStatus }
})

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
  Channel: class { constructor(readonly onmessage: (n: number) => void) {} },
}))

afterEach(() => {
  vi.useRealTimers()
  vi.resetAllMocks()
  useUpdateStatus.setState({ phase: 'idle' }, true)
})

it('keeps a single download active and ignores progress after verification', async () => {
  const pending = Promise.withResolvers<string>()
  vi.mocked(invoke).mockReturnValueOnce(pending.promise)
  const check = checkForUpdates()
  expect(useUpdateStatus.getState().phase).toBe('checking')
  await checkForUpdates()
  const { progress } = vi.mocked(invoke).mock.calls[0][1] as { progress: Channel<number> }
  progress.onmessage(42)
  expect(useUpdateStatus.getState()).toEqual({ phase: 'downloading', percent: 42 })
  await checkForUpdates()
  progress.onmessage(100)
  expect(useUpdateStatus.getState()).toEqual({ phase: 'downloading', percent: 99 })
  pending.resolve('2.0.0')
  await check
  progress.onmessage(99)
  expect(useUpdateStatus.getState()).toEqual({ phase: 'ready', version: '2.0.0' })
  await checkForUpdates()
  expect(invoke).toHaveBeenCalledTimes(1)
  await installUpdate()
  expect(invoke).toHaveBeenLastCalledWith('install_update')
})

it('ignores delayed progress from a failed download during a retry', async () => {
  const failed = Promise.withResolvers<string>()
  const retry = Promise.withResolvers<string>()
  vi.mocked(invoke).mockReturnValueOnce(failed.promise).mockReturnValueOnce(retry.promise)
  const first = checkForUpdates()
  const { progress } = vi.mocked(invoke).mock.calls[0][1] as { progress: Channel<number> }
  progress.onmessage(99)
  failed.reject('signature rejected')
  await first
  expect(useUpdateStatus.getState()).toEqual({ phase: 'error', message: 'signature rejected' })
  const second = checkForUpdates()
  progress.onmessage(100)
  expect(useUpdateStatus.getState()).toEqual({ phase: 'checking' })
  retry.resolve('2.0.0')
  await second
  expect(useUpdateStatus.getState()).toEqual({ phase: 'ready', version: '2.0.0' })
})

it('allows retry after a failed check without scheduling an install', async () => {
  vi.mocked(invoke).mockRejectedValueOnce('offline').mockResolvedValueOnce(null)
  await checkForUpdates()
  expect(useUpdateStatus.getState()).toEqual({ phase: 'error', message: 'offline' })
  await checkForUpdates()
  expect(useUpdateStatus.getState()).toEqual({ phase: 'current' })
  expect(vi.mocked(invoke).mock.calls.map(([name]) => name)).toEqual(['check_for_updates', 'check_for_updates'])
})

it('renders the loader, download percentage next to the button, and verified version', async () => {
  const pending = Promise.withResolvers<string>()
  vi.mocked(invoke).mockReturnValueOnce(pending.promise)
  const settings = createElement(UpdateSettings, {
    enabled: false,
    disabled: false,
    onChange: vi.fn(),
    onInstall: vi.fn(),
  })
  const check = checkForUpdates()
  expect(renderToStaticMarkup(settings)).toContain('update-spinner')
  const { progress } = vi.mocked(invoke).mock.calls[0][1] as { progress: Channel<number> }
  progress.onmessage(42)
  const downloading = renderToStaticMarkup(settings)
  expect(downloading).toMatch(/id="check-for-updates"[^>]*>[\s\S]*?<\/button><div class="update-progress"><progress[^>]*value="42"/)
  expect(downloading).toContain('42%')
  expect(downloading).not.toContain('id="install-update"')
  pending.resolve('2.0.0')
  await check
  const ready = renderToStaticMarkup(settings)
  expect(ready).toContain('value="100"')
  expect(ready).toContain('Frost 2.0.0')
  expect(ready).toContain('id="install-update"')
})

it('checks on startup and daily until disabled', async () => {
  vi.useFakeTimers()
  vi.mocked(invoke).mockResolvedValue(null)
  const stop = scheduleUpdates()
  expect(invoke).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(86_400_000)
  expect(invoke).toHaveBeenCalledTimes(2)
  stop()
  await vi.advanceTimersByTimeAsync(86_400_000)
  expect(invoke).toHaveBeenCalledTimes(2)
  expect(vi.getTimerCount()).toBe(0)
})
