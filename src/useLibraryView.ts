import { useCallback, useMemo, useState } from 'react'
import { selectedTorrent, visibleTorrents, type LibraryFilter } from './library'
import { useLibrarySort } from './useLibrarySort'
import { useTransferSnapshot } from './useTransferSnapshot'
import type { UiPrefs } from './uiPrefs'

export function useLibraryView(uiPrefs: UiPrefs) {
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<LibraryFilter>('all')
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const { sort, ascending, handleColumnSort } = useLibrarySort()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const snapshot = useTransferSnapshot(firstId => setSelectedId(current => current ?? firstId))
  const { torrents, torrentHistories } = snapshot

  const selectRow = useCallback((id: string) => {
    setSelectedId(id)
    setMobileInspectorOpen(true)
  }, [])

  const effectiveTagFilter = uiPrefs.hideTags ? null : tagFilter
  const visible = useMemo(() => visibleTorrents(torrents, search, filter, sort, ascending, {
    tagId: effectiveTagFilter,
    torrentTags: uiPrefs.torrentTags,
  }), [torrents, search, filter, sort, ascending, effectiveTagFilter, uiPrefs.torrentTags])
  const selected = useMemo(() => selectedTorrent(visible, selectedId), [visible, selectedId])
  const activeTag = uiPrefs.tags.find(tag => tag.id === effectiveTagFilter)
  const selectedHistory = selected ? torrentHistories[selected.id] : undefined
  const closeInspector = useCallback(() => setMobileInspectorOpen(false), [])

  return {
    ...snapshot,
    search, setSearch, filter, setFilter, effectiveTagFilter, setTagFilter, activeTag,
    sort, ascending, handleColumnSort, visible, selected, selectedHistory, selectRow,
    mobileInspectorOpen, closeInspector,
  }
}
