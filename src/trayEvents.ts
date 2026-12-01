import { listen } from '@tauri-apps/api/event'

export function subscribeToTray(add: () => void, settings: () => void, showError: (message: string) => void) {
  let active = true
  const subscriptions = [
    listen<string>('frost://action', ({ payload }) => {
      if (active && payload === 'add') add()
      if (active && payload === 'settings') settings()
    }),
    listen<string>('frost://error', ({ payload }) => {
      if (active) showError(payload)
    }),
  ].map(subscription => subscription.catch(() => {
    if (active) showError('Не удалось подключиться к меню трея.')
  }))

  return () => {
    active = false
    for (const subscription of subscriptions) void subscription.then(unlisten => unlisten?.())
  }
}
