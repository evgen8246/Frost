import { expect, it, vi } from 'vitest'
import { createFileRefresh } from '../../src/fileRefresh'

it('coalesces progress changes during a request and publishes the final update', async () => {
  let finish!: (value: number) => void
  const first = new Promise<number>(resolve => { finish = resolve })
  const load = vi.fn(async () => 100).mockReturnValueOnce(first)
  const publish = vi.fn()
  const loader = createFileRefresh(load, publish)
  const done = loader.refresh()
  void loader.refresh()
  void loader.refresh()
  expect(load).toHaveBeenCalledTimes(1)
  finish(75)
  await done
  expect(load).toHaveBeenCalledTimes(2)
  expect(publish.mock.calls).toEqual([[75], [100]])
})

it('ignores both late replies and pending updates after switching torrents', async () => {
  const load = vi.fn(async () => 50)
  const publish = vi.fn()
  const loader = createFileRefresh(load, publish)
  const done = loader.refresh()
  void loader.refresh()
  loader.dispose()
  await done
  await loader.refresh()
  expect(load).toHaveBeenCalledTimes(1)
  expect(publish).not.toHaveBeenCalled()
})

it('can refresh again after an IPC failure', async () => {
  const load = vi.fn(async () => 50).mockRejectedValueOnce(new Error('busy'))
  const publish = vi.fn()
  const loader = createFileRefresh(load, publish)
  await loader.refresh()
  await loader.refresh()
  expect(publish.mock.calls).toEqual([[null], [50]])
})
