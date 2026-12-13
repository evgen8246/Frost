import { useCallback, useRef, useState } from 'react'

interface ToastItem {
  id: number
  message: string
  actionLabel?: string
  onAction?: () => void
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastCounter = useRef(1)

  const dismissToast = useCallback((id: number) => {
    setToasts(current => current.filter(item => item.id !== id))
  }, [])

  const pushToast = useCallback((message: string, actionLabel?: string, onAction?: () => void) => {
    const id = toastCounter.current++
    setToasts(current => [...current.slice(-2), { id, message, actionLabel, onAction }])
    window.setTimeout(() => {
      dismissToast(id)
    }, 5500)
  }, [dismissToast])

  return { toasts, pushToast, dismissToast }
}
