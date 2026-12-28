import { errorMessage, invoke } from './ipc'

export function saveFileSelection(id: string, selectedFiles: number[]) {
  return invoke('set_file_priority', { id, selectedFiles })
}

// Leaving the inspector detaches its feedback, but cannot cancel a write in the engine.
export function createSelectionWriter(id: string) {
  let active = true

  async function save(indices: number[], onError: (message: string) => void, onLateError: (message: string) => void) {
    if (!active || !indices.length) return false
    try {
      await saveFileSelection(id, indices)
      return active
    } catch (cause) {
      const message = errorMessage(cause, 'Не удалось изменить выбор файлов.')
      if (active) onError(message)
      else onLateError(message)
      return false
    }
  }

  return { save, dispose: () => { active = false } }
}
