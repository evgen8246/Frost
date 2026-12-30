import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { nextPendingSource, subscribeToSources } from '../../src/pendingSources'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn() }))
beforeEach(() => vi.resetAllMocks())
afterEach(() => { vi.useRealTimers() })

it('retries a failed source read without another launch or duplicate listeners', async () => {
  vi.useFakeTimers()
  vi.mocked(listen).mockResolvedValue(vi.fn())
  vi.mocked(invoke).mockRejectedValueOnce('busy').mockResolvedValueOnce(['a.torrent'])
  const receive = vi.fn()
  const setSourceError = vi.fn()
  const close = subscribeToSources(receive, setSourceError)
  await vi.advanceTimersByTimeAsync(750)
  expect(setSourceError.mock.calls).toEqual([['busy'], ['']])
  expect(receive).toHaveBeenCalledExactlyOnceWith(['a.torrent'])
  expect(listen).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
  close()
})

it('holds the next source until the previous error is cleared', () => {
  const queue = ['next.torrent', 'magnet:?xt=urn:btih:123']
  expect(nextPendingSource(queue, 'Invalid torrent')).toBeNull()
  expect(nextPendingSource(queue, '')).toEqual({ kind: 'file', value: 'next.torrent' })
  expect(nextPendingSource(queue.slice(1), '')).toEqual({ kind: 'magnet', value: queue[1] })
  expect(nextPendingSource([], '')).toBeNull()
})

it('registers for future launches before draining cold-launch sources', async () => {
  const stopListening = vi.fn()
  let register!: (stop: () => void) => void
  vi.mocked(listen).mockReturnValue(new Promise(resolve => { register = resolve }))
  vi.mocked(invoke).mockResolvedValue(['first.torrent', 'magnet:?xt=urn:btih:123'])
  const receive = vi.fn()
  const close = subscribeToSources(receive, vi.fn())
  expect(invoke).not.toHaveBeenCalled()
  register(stopListening)
  await vi.waitFor(() => expect(receive).toHaveBeenCalledWith(['first.torrent', 'magnet:?xt=urn:btih:123']))
  expect(invoke).toHaveBeenCalledWith('take_pending_sources')
  close()
  expect(stopListening).toHaveBeenCalledOnce()
})

it('preserves order if several launches arrive during a drain', async () => {
  vi.mocked(listen).mockResolvedValue(vi.fn())
  let first!: (sources: string[]) => void
  vi.mocked(invoke).mockReturnValueOnce(new Promise(resolve => { first = resolve })).mockResolvedValueOnce(['b.torrent'])
  const receive = vi.fn()
  const close = subscribeToSources(receive, vi.fn())
  await vi.waitFor(() => expect(invoke).toHaveBeenCalledOnce())
  const [event, notify] = vi.mocked(listen).mock.calls[0]
  notify({event, id: 1, payload: null})
  notify({event, id: 2, payload: null})
  expect(invoke).toHaveBeenCalledOnce()
  first(['a.torrent'])
  await vi.waitFor(() => expect(receive.mock.calls).toEqual([[['a.torrent']], [['b.torrent']]]))
  close()
})

it('releases a late subscription without consuming sources after unmount', async () => {
  const stopListening = vi.fn()
  vi.mocked(listen).mockResolvedValue(stopListening)
  subscribeToSources(vi.fn(), vi.fn())()
  await vi.waitFor(() => expect(stopListening).toHaveBeenCalledOnce())
  expect(invoke).not.toHaveBeenCalled()
})

it.each([true, false])('hands an unfinished read to the next subscription (overlap: %s)', async overlap => {
  vi.mocked(listen).mockResolvedValue(vi.fn())
  let finishFirstRead!: (sources: string[]) => void
  vi.mocked(invoke)
    .mockReturnValueOnce(new Promise(resolve => { finishFirstRead = resolve }))
    .mockResolvedValueOnce(['later.torrent'])

  const firstReceive = vi.fn()
  const stopFirst = subscribeToSources(firstReceive, vi.fn())
  await vi.waitFor(() => expect(invoke).toHaveBeenCalledOnce())
  stopFirst()

  const nextReceive = vi.fn()
  let stopNext: () => void
  if (overlap) {
    stopNext = subscribeToSources(nextReceive, vi.fn())
    await Promise.resolve()
    expect(invoke).toHaveBeenCalledOnce()
    finishFirstRead(['earlier.torrent'])
  } else {
    finishFirstRead(['earlier.torrent'])
    await Promise.resolve()
    stopNext = subscribeToSources(nextReceive, vi.fn())
  }

  await vi.waitFor(() => expect(nextReceive.mock.calls).toEqual([[['earlier.torrent']], [['later.torrent']]]))
  expect(firstReceive).not.toHaveBeenCalled()
  expect(invoke).toHaveBeenCalledTimes(2)
  stopNext()
})
