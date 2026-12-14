import { useEffect, type RefObject } from 'react'

export function useLibraryShortcuts(
  searchInputRef: RefObject<HTMLInputElement | null>,
  toggleRail: () => void,
  closeInspector: () => void,
) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (!target || target.matches('input, textarea, select')) {
        if (event.key === 'Escape' && target?.matches('input')) target.blur()
        return
      }
      if (document.querySelector('dialog[open]') || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === '/') {
        event.preventDefault()
        searchInputRef.current?.focus()
      } else if (event.key === '[') {
        toggleRail()
      } else if (event.key === 'Escape') {
        closeInspector()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [searchInputRef, toggleRail, closeInspector])
}
