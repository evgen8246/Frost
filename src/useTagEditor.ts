import { useState } from 'react'
import type { Language } from './locale'
import { createTag, deleteTag, renameTag, restoreDeletedTag, type UiPrefs } from './uiPrefs'

interface TagEditorOptions {
  uiPrefs: UiPrefs
  updateUiPrefs: (updater: UiPrefs | ((current: UiPrefs) => UiPrefs)) => void
  language: Language
  t: (text: string) => string
  pushToast: (message: string, actionLabel?: string, onAction?: () => void) => void
  onDeleted: (id: string) => void
}

export function useTagEditor({ uiPrefs, updateUiPrefs, language, t, pushToast, onDeleted }: TagEditorOptions) {
  const [tagComposerOpen, setTagComposerOpen] = useState(false)
  const [tagInput, setTagInput] = useState('')
  const [editingTagId, setEditingTagId] = useState<string | null>(null)
  const [editingTagName, setEditingTagName] = useState('')

  function submitNewTag() {
    const result = createTag(uiPrefs.tags, tagInput)
    if ('error' in result) {
      if (result.error === 'duplicate') {
        pushToast(
          language === 'en' ? `Tag "${result.normalized}" already exists` : `Метка «${result.normalized}» уже есть`,
        )
      }
      return
    }
    updateUiPrefs(prev => ({ ...prev, tags: result.tags }))
    setTagInput('')
    setTagComposerOpen(false)
  }

  function commitRenameTag(id: string) {
    if (editingTagId !== id) return
    const result = renameTag(uiPrefs.tags, id, editingTagName)
    setEditingTagId(null)
    if ('error' in result) {
      if (result.error === 'duplicate') {
        pushToast(
          language === 'en' ? `Tag "${result.normalized}" already exists` : `Метка «${result.normalized}» уже есть`,
        )
      }
      return
    }
    updateUiPrefs(prev => ({ ...prev, tags: result.tags }))
  }

  function handleDeleteTag(id: string) {
    const deleted = deleteTag(uiPrefs, id)
    if (!deleted) return
    updateUiPrefs(deleted.prefs)
    onDeleted(id)
    pushToast(
      language === 'en' ? `Tag "${deleted.removed.name}" deleted` : `Метка «${deleted.removed.name}» удалена`,
      t('Отменить'),
      () => updateUiPrefs(prev => restoreDeletedTag(prev, deleted.removed, deleted.index, deleted.affectedTorrentIds)),
    )
  }

  return {
    tagComposerOpen, setTagComposerOpen, tagInput, setTagInput, editingTagId,
    setEditingTagId, editingTagName, setEditingTagName, submitNewTag,
    commitRenameTag, handleDeleteTag,
  }
}
