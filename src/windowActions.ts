export type WindowAction = 'minimize' | 'toggleMaximize' | 'hide'

type WindowControls = Record<WindowAction, () => Promise<void>>

export async function runWindowAction(window: WindowControls, action: WindowAction) {
  try {
    await window[action]()
    return null
  } catch {
    return 'Не удалось выполнить действие с окном.'
  }
}
