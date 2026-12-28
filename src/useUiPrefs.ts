import { useCallback, useState } from 'react'
import { assignTorrentTag, loadUiPrefs, saveUiPrefs, type UiPrefs } from './uiPrefs'

export function useUiPrefs() {
  const [uiPrefs, setUiPrefs] = useState<UiPrefs>(() => loadUiPrefs())
  const updateUiPrefs = useCallback((updater: UiPrefs | ((current: UiPrefs) => UiPrefs)) => {
    setUiPrefs(current => {
      const next = typeof updater === 'function' ? updater(current) : updater
      saveUiPrefs(next)
      return next
    })
  }, [])
  const toggleRail = useCallback(() => updateUiPrefs(prev => ({ ...prev, rail: !prev.rail })), [updateUiPrefs])

  function setTorrentTag(torrentId: string, tagId: string | null) {
    updateUiPrefs(prev => ({
      ...prev,
      torrentTags: assignTorrentTag(prev.torrentTags, torrentId, tagId),
    }))
  }

  return { uiPrefs, updateUiPrefs, toggleRail, setTorrentTag }
}
