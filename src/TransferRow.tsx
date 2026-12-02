import { invoke } from '@tauri-apps/api/core'
import { ArrowDown, ArrowUp, ListMinus, Pause, Play, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { adjacentQueuePosition, availableTransferToggle, formatBytes, formatEta, progressPercent, statusText, transferRequest, type Torrent } from './transfers'

const actions = {
  pause: { label: 'Приостановить', icon: Pause },
  resume: { label: 'Возобновить', icon: Play },
  recheck: { label: 'Перепроверить файлы', icon: RotateCcw },
  remove: { label: 'Убрать из списка, сохранив файлы', icon: ListMinus },
} as const

function showConfirmation(element: HTMLDialogElement | null) {
  if (element && !element.open) element.showModal()
}

export function TransferRow({ torrent, queueLength, onError }: { torrent: Torrent; queueLength: number; onError: (error: string) => void }) {
  const [pending, setPending] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const percent = progressPercent(torrent)
  const toggle = availableTransferToggle(torrent.status)

  async function run(request: { command: string; args: Record<string, unknown> }) {
    setPending(true)
    onError('')
    try {
      await invoke(request.command, request.args)
    } catch (cause) {
      onError(typeof cause === 'string' ? cause : 'Не удалось выполнить действие.')
    } finally {
      setPending(false)
    }
  }

  return (
    <li className="transfer" data-torrent-id={torrent.id}>
      <div className="transfer-heading">
        <h2 title={torrent.name}>{torrent.name}</h2>
        <span className="transfer-status">{statusText[torrent.status]}</span>
      </div>
      <progress aria-label={'Прогресс ' + torrent.name} value={percent} max={100} />
      <div className="transfer-footer">
        <div className="transfer-stats">
          <span>{formatBytes(torrent.downloadedBytes)} из {formatBytes(torrent.totalBytes)}</span>
          <span>{percent}%{torrent.downloadBps > 0 && ` · ↓ ${formatBytes(torrent.downloadBps)}/с`}</span>
        </div>
        <div className="transfer-actions">
          {(['up', 'down'] as const).map(direction => {
            const position = adjacentQueuePosition(torrent.queuePosition, direction, queueLength)
            const label = direction === 'up' ? 'Выше в очереди' : 'Ниже в очереди'
            const Icon = direction === 'up' ? ArrowUp : ArrowDown
            return <button key={direction} data-queue-action={direction} type="button" title={label} aria-label={label}
              disabled={pending || position === null}
              onClick={() => position !== null && void run({ command: 'move_torrent', args: { id: torrent.id, position } })}>
              <Icon size={15} aria-hidden="true" />
            </button>
          })}
          {([toggle, 'recheck', 'remove'] as const).map(action => {
            if (action === null) return null
            const { label, icon: Icon } = actions[action]
            return (
              <button key={action} type="button" title={label} aria-label={label}
                disabled={pending || (action === 'recheck' && torrent.status === 'checking')}
                onClick={() => void run(transferRequest(action, torrent.id))}>
                <Icon size={15} aria-hidden="true" />
              </button>
            )
          })}
          <button type="button" aria-label="Удалить торрент и файлы" title="Удалить торрент и файлы"
            disabled={pending} onClick={() => setConfirmDelete(true)}>
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="transfer-stats" aria-label="Статистика передачи">
        <span>Пиры: {torrent.peers} · Сиды: {torrent.seeds ?? '—'}</span>
        <span>↑ {formatBytes(torrent.uploadBps)}/с</span>
        <span>Осталось: {formatEta(torrent.etaSeconds)}</span>
        <span>Рейтинг: {torrent.ratio?.toLocaleString('ru', { maximumFractionDigits: 2 }) ?? '—'}</span>
      </div>
      {torrent.error && <p className="error">{torrent.error}</p>}
      {confirmDelete && <dialog className="add-dialog" ref={showConfirmation} aria-label="Удалить скачанные файлы?"
        onClose={() => setConfirmDelete(false)}>
        <h2>Удалить скачанные файлы?</h2>
        <p className="torrent-preview-name">Frost удалит «{torrent.name}» из библиотеки и сотрёт скачанные файлы с диска.</p>
        <div className="dialog-actions">
          <button type="button" className="secondary" aria-label="Отмена"
            onClick={event => event.currentTarget.closest('dialog')?.close()}>Отмена</button>
          <button type="button" className="destructive" aria-label="Удалить с диска"
            onClick={event => {
              event.currentTarget.closest('dialog')?.close()
              void run(transferRequest('deleteConfirmed', torrent.id))
            }}>Удалить с диска</button>
        </div>
      </dialog>}
    </li>
  )
}
