import { afterEach, expect, it, vi } from 'vitest'
import { listen } from '@tauri-apps/api/event'
import { subscribeToTray } from '../../src/trayEvents'

vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn() }))
afterEach(() => vi.resetAllMocks())

it('opens the picker on add and forwards background errors while mounted', async () => {
  const unlisten = vi.fn()
  vi.mocked(listen).mockResolvedValue(unlisten)
  const add = vi.fn()
  const settings = vi.fn()
  const showError = vi.fn()
  const stop = subscribeToTray(add, settings, showError)
  const [[actionEvent, action], [errorEvent, error]] = vi.mocked(listen).mock.calls
  action({ event: actionEvent, id: 1, payload: 'settings' })
  expect(settings).toHaveBeenCalledOnce()
  expect(add).not.toHaveBeenCalled()
  action({ event: actionEvent, id: 1, payload: 'add' })
  error({ event: errorEvent, id: 2, payload: 'Ошибка передачи' })
  expect(actionEvent).toBe('frost://action')
  expect(errorEvent).toBe('frost://error')
  expect(add).toHaveBeenCalledOnce()
  expect(showError).toHaveBeenCalledWith('Ошибка передачи')
  stop()
  action({ event: actionEvent, id: 1, payload: 'add' })
  error({ event: errorEvent, id: 2, payload: 'late' })
  expect(add).toHaveBeenCalledOnce()
  expect(showError).toHaveBeenCalledOnce()
  await vi.waitFor(() => expect(unlisten).toHaveBeenCalledTimes(2))
})

it('surfaces registration failures and releases the remaining listener', async () => {
  const unlisten = vi.fn()
  vi.mocked(listen).mockRejectedValueOnce(new Error('registration failed')).mockResolvedValue(unlisten)
  const showError = vi.fn()
  const stop = subscribeToTray(vi.fn(), vi.fn(), showError)
  await vi.waitFor(() => expect(showError).toHaveBeenCalledWith('Не удалось подключиться к меню трея.'))
  stop()
  await vi.waitFor(() => expect(unlisten).toHaveBeenCalledOnce())
})
