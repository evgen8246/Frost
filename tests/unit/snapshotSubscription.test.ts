import { afterEach, expect, it, vi } from 'vitest'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { subscribeToSnapshots } from '../../src/snapshotSubscription'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn() }))
afterEach(() => {
  vi.useRealTimers()
  vi.resetAllMocks()
})

const snapshot = {
  torrents: [],
  stats: { downloadBps: 0, uploadBps: 0, downloadedBytes: 0, uploadedBytes: 0, activeDownloads: 0 },
}

function start() {
  const unlisten = vi.fn()
  vi.mocked(listen).mockResolvedValue(unlisten)
  const receive = vi.fn()
  const onError = vi.fn()
  const stop = subscribeToSnapshots(receive, onError)
  const [[event, handler]] = vi.mocked(listen).mock.calls
  const publish = () => handler({ event, id: 1, payload: snapshot })
  return { receive, onError, stop, publish, unlisten }
}

it('requests a snapshot after registration and continues receiving events', async () => {
  vi.mocked(invoke).mockResolvedValue(snapshot)
  const { receive, publish, stop } = start()
  expect(invoke).not.toHaveBeenCalled()
  await vi.waitFor(() => expect(receive).toHaveBeenCalledWith(snapshot))
  expect(invoke).toHaveBeenCalledWith('initial_snapshot')
  publish()
  expect(receive).toHaveBeenCalledTimes(2)
  stop()
})

it('skips the request if registration already delivered a live event', async () => {
  const { publish, stop, receive } = start()
  publish()
  await Promise.resolve()
  expect(invoke).not.toHaveBeenCalled()
  expect(receive).toHaveBeenCalledOnce()
  stop()
})

it('ignores stale startup data when a newer snapshot arrived first', async () => {
  let resolve!: (value: unknown) => void
  vi.mocked(invoke).mockReturnValue(new Promise(done => { resolve = done }))
  const { receive, publish, stop } = start()
  await Promise.resolve()
  publish()
  resolve({ ...snapshot, stats: { ...snapshot.stats, activeDownloads: 1 } })
  await Promise.resolve()
  expect(receive).toHaveBeenCalledExactlyOnceWith(snapshot)
  stop()
})

it.each(['busy', 'rejected'])('keeps the stream when the initial read is %s', async mode => {
  if (mode === 'busy') vi.mocked(invoke).mockResolvedValue(null)
  else vi.mocked(invoke).mockRejectedValue(new Error('read failed'))
  const { receive, onError, publish, stop } = start()
  await Promise.resolve()
  await Promise.resolve()
  expect(receive).not.toHaveBeenCalled()
  publish()
  expect(receive).toHaveBeenCalledOnce()
  expect(onError).not.toHaveBeenCalled()
  stop()
})

it('ignores an in-flight read and queued events after unmount', async () => {
  let resolve!: (value: unknown) => void
  vi.mocked(invoke).mockReturnValue(new Promise(done => { resolve = done }))
  const { receive, publish, stop, unlisten } = start()
  await vi.waitFor(() => expect(invoke).toHaveBeenCalledOnce())
  stop()
  publish()
  resolve(snapshot)
  await Promise.resolve()
  await Promise.resolve()
  expect(unlisten).toHaveBeenCalledOnce()
  expect(receive).not.toHaveBeenCalled()
})

it('surfaces a failed registration without requesting data', async () => {
  vi.mocked(listen).mockRejectedValue(new Error('listen failed'))
  const onError = vi.fn()
  const stop = subscribeToSnapshots(vi.fn(), onError)
  await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce())
  expect(invoke).not.toHaveBeenCalled()
  stop()
})

it('recovers a quiet library after failed registration and initial reads', async () => {
  vi.useFakeTimers()
  vi.mocked(listen).mockRejectedValueOnce(new Error('offline'))
  vi.mocked(invoke).mockRejectedValueOnce('busy').mockResolvedValueOnce(null).mockResolvedValue(snapshot)
  const { receive, stop, unlisten } = start()
  await vi.advanceTimersByTimeAsync(3000)
  expect(listen).toHaveBeenCalledTimes(2)
  expect(invoke).toHaveBeenCalledTimes(3)
  expect(receive).toHaveBeenCalledExactlyOnceWith(snapshot)
  expect(vi.getTimerCount()).toBe(0)
  stop()
  expect(unlisten).toHaveBeenCalledOnce()
})

it('cancels pending reads on a live event or unmount', async () => {
  vi.useFakeTimers()
  vi.mocked(invoke).mockResolvedValue(null)
  const first = start()
  const second = start()
  await vi.advanceTimersByTimeAsync(0)
  expect(vi.getTimerCount()).toBe(2)
  first.publish()
  second.stop()
  expect(vi.getTimerCount()).toBe(0)
  first.stop()
})
