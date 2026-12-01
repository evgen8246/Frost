import { describe, expect, it, vi } from 'vitest'
import { type WindowAction, runWindowAction } from '../../src/windowActions'

function windowControls() {
  return {
    minimize: vi.fn().mockResolvedValue(undefined),
    toggleMaximize: vi.fn().mockResolvedValue(undefined),
    hide: vi.fn().mockResolvedValue(undefined),
  }
}

describe('window controls', () => {
  const actions: WindowAction[] = ['minimize', 'toggleMaximize', 'hide']

  it.each(actions)('runs only %s', async (action) => {
    const controls = windowControls()
    await expect(runWindowAction(controls, action)).resolves.toBeNull()
    for (const other of actions) {
      expect(controls[other]).toHaveBeenCalledTimes(other === action ? 1 : 0)
    }
  })

  it('returns a message for a rejected native command', async () => {
    const controls = windowControls()
    controls.hide.mockRejectedValueOnce(new Error('IPC denied'))
    await expect(runWindowAction(controls, 'hide')).resolves.toBe('Не удалось выполнить действие с окном.')
  })
})
