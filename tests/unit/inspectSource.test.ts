import { beforeEach, expect, it, vi } from 'vitest'
import { invoke } from '@tauri-apps/api/core'
import { inspectSource } from '../../src/inspectSource'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))
const preview = { id: 'id', name: 'example', files: [] }
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(invoke).mockResolvedValue(preview)
})

it('waits for explicit consent before asking the engine for magnet metadata', async () => {
  let answer!: (allowed: boolean) => void
  const consent = new Promise<boolean>(resolve => { answer = resolve })
  const source = { kind: 'magnet', value: 'magnet:?xt=urn:btih:123' } as const
  const pending = inspectSource(source, () => consent)
  expect(invoke).not.toHaveBeenCalled()
  answer(true)
  expect(await pending).toEqual({ source, preview })
  expect(invoke).toHaveBeenCalledExactlyOnceWith('inspect_torrent', { source: source.value })
})

it.each(['file', 'magnet'] as const)('never inspects a declined magnet tagged as %s', async kind => {
  const confirm = vi.fn(async () => false)
  expect(await inspectSource({ kind, value: 'MAGNET:?xt=urn:btih:123' }, confirm)).toBeNull()
  expect(confirm).toHaveBeenCalledOnce()
  expect(invoke).not.toHaveBeenCalled()
})

it('previews a local torrent without a network consent prompt', async () => {
  const confirm = vi.fn(async () => false)
  const source = { kind: 'file', value: 'C:\\Downloads\\magnet.torrent' } as const
  expect(await inspectSource(source, confirm)).toEqual({ source, preview })
  expect(confirm).not.toHaveBeenCalled()
  expect(invoke).toHaveBeenCalledExactlyOnceWith('inspect_torrent', { source: source.value })
})

it('does not open a broken add dialog when the preview is missing', async () => {
  vi.mocked(invoke).mockResolvedValue(null)
  const source = { kind: 'file', value: 'example.torrent' } as const
  await expect(inspectSource(source, async () => false)).rejects.toThrow('Missing torrent preview')
})
