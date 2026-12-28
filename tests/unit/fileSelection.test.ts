import { beforeEach, expect, it, vi } from 'vitest'
import { invoke } from '@tauri-apps/api/core'
import { createSelectionWriter } from '../../src/fileSelection'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))
beforeEach(() => vi.resetAllMocks())

it('routes a late failure to the original torrent notification without replacing the current alert', async () => {
  vi.mocked(invoke).mockRejectedValueOnce('Ошибка записи')
  const writer = createSelectionWriter('first')
  const alert = vi.fn()
  const notify = vi.fn()
  const pending = writer.save([0, 2], alert, notify)
  writer.dispose()
  expect(await pending).toBe(false)
  expect(alert).not.toHaveBeenCalled()
  expect(notify).toHaveBeenCalledWith('Ошибка записи')
})

it('does not publish a late success or initiate another write after disposal', async () => {
  vi.mocked(invoke).mockResolvedValueOnce(undefined)
  const writer = createSelectionWriter('first')
  const pending = writer.save([2], vi.fn(), vi.fn())
  writer.dispose()
  expect(await pending).toBe(false)
  expect(await writer.save([0], vi.fn(), vi.fn())).toBe(false)
  expect(invoke).toHaveBeenCalledTimes(1)
})

it('keeps the active error visible and allows a retry with non-contiguous engine indices', async () => {
  vi.mocked(invoke).mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error()).mockResolvedValueOnce(undefined)
  const writer = createSelectionWriter('active')
  const alert = vi.fn()
  const notify = vi.fn()
  expect(await writer.save([], alert, notify)).toBe(true)
  expect(invoke).toHaveBeenCalledWith('set_file_priority', { id: 'active', selectedFiles: [] })
  expect(await writer.save([0, 2], alert, notify)).toBe(false)
  expect(alert).toHaveBeenCalledWith('Не удалось изменить выбор файлов.')
  expect(notify).not.toHaveBeenCalled()
  expect(await writer.save([0, 2], alert, notify)).toBe(true)
  expect(invoke).toHaveBeenLastCalledWith('set_file_priority', { id: 'active', selectedFiles: [0, 2] })
})
