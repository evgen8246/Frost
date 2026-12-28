import { subscribeToEvent } from './eventSubscription'

export function subscribeToTray(add: () => void, settings: () => void, showError: (message: string) => void) {
  const onError = () => showError('Не удалось подключиться к меню трея.')
  const stopActions = subscribeToEvent<string>('frost://action', payload => {
    if (payload === 'add') add()
    if (payload === 'settings') settings()
  }, onError)
  const stopErrors = subscribeToEvent('frost://error', showError, onError)

  return () => {
    stopActions()
    stopErrors()
  }
}
