import { useState } from 'react'
import type { LibrarySort } from './library'

export function useLibrarySort() {
  const [sort, setSort] = useState<LibrarySort>('queue')
  const [ascending, setAscending] = useState(false)

  function handleColumnSort(nextSort: LibrarySort) {
    if (sort !== nextSort) {
      setSort(nextSort)
      setAscending(true)
    } else if (ascending) {
      setAscending(false)
    } else {
      setSort('queue')
      setAscending(false)
    }
  }

  return { sort, ascending, handleColumnSort }
}
