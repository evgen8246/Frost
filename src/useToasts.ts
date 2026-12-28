import { useCallback, useEffect, useRef, useState } from 'react'

interface ToastItem {
  id: number
  message: string
  actionLabel?: string
  onAction?: () => void
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastCounter = useRef(1)
  const timers = useRef(new Map<number, number>())

  useEffect(() => {
    const pending = timers.current
    return () => {
      for (const timer of pending.values()) window.clearTimeout(timer)
      pending.clear()
    }
  }, [])

  const dismissToast = useCallback((id: number) => {
    window.clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    setToasts(current => current.filter(item => item.id !== id))
  }, [])

  const pushToast = useCallback((message: string, actionLabel?: string, onAction?: () => void) => {
    const id = toastCounter.current++
    const oldest = timers.current.keys().next().value
    if (timers.current.size >= 3 && oldest !== undefined) dismissToast(oldest)
    setToasts(current => [...current, { id, message, actionLabel, onAction }])
    timers.current.set(id, window.setTimeout(() => dismissToast(id), 5500))
  }, [dismissToast])

  return { toasts, pushToast, dismissToast }
}
