import { useLocale } from './locale'
import { invoke } from '@tauri-apps/api/core'
import { ArrowDown, ArrowUp, FileArchive, FolderOpen, Info, ListMinus, Pause, Play, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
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

function designStatus(status: Torrent['status'], percent: number) {
  if (status === 'seeding') return 'seed'
  if (status === 'paused' && percent >= 100) return 'done'
  if (status === 'paused') return 'paused'
  if (status === 'error') return 'error'
  return 'down'
}

export function TransferRow({
  torrent,
  queueLength,
  tagColor,
  onError,
  onDetails,
  openingDialog,
  selected,
  tabStop,
  onSelect,
  actionHost,
}: {
  openingDialog: boolean
  torrent: Torrent
  queueLength: number
  tagColor?: string
  onError: (error: string) => void
  onDetails: (id: string) => Promise<void>
  selected: boolean
  tabStop: boolean
  onSelect: (id: string) => void
  actionHost: HTMLDivElement | null
}) {
  const { language, t } = useLocale()
  const [pending, setPending] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const percent = progressPercent(torrent)
  const toggle = availableTransferToggle(torrent.status)
  const rate = torrent.downloadBps || torrent.uploadBps
  const direction = torrent.downloadBps ? '↓' : '↑'
  const size = formatBytes(torrent.totalBytes, language)
  const speed = rate > 0 ? `${direction} ${formatBytes(rate, language)}/${t('с')}` : '—'
  const eta = formatEta(torrent.etaSeconds, language)
  const st = designStatus(torrent.status, percent)
  const isRunning = torrent.status === 'downloading'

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
    <li
      className={`transfer row${selected ? ' on' : ''}${isRunning ? ' run' : ''}`}
      data-torrent-id={torrent.id}
      data-status={torrent.status}
      data-st={st}
      style={tagColor ? ({ '--tc': tagColor } as React.CSSProperties) : undefined}
    >
      <div className="transfer-row-inner">
        <button
          className="transfer-select"
          type="button"
          aria-pressed={selected}
          tabIndex={tabStop ? 0 : -1}
          onClick={() => onSelect(torrent.id)}
          onDoubleClick={() => void run({ command: 'open_download_folder', args: { id: torrent.id } })}
          onKeyDown={event => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
            event.preventDefault()
            const row = event.currentTarget.closest('.transfer')
            const adjacent = event.key === 'ArrowUp' ? row?.previousElementSibling : row?.nextElementSibling
            const next = adjacent?.querySelector<HTMLButtonElement>('.transfer-select')
            if (next) {
              next.focus()
              next.click()
            }
          }}
        >
          <span className="ico transfer-file" aria-hidden="true">
            <FileArchive size={16} aria-hidden="true" />
          </span>
          <span className="cells">
            <span className="nm transfer-name">
              <b title={torrent.name}>{torrent.name}</b>
              <span className="trk">
                <i className="bar" style={{ width: `${percent}%` }} />
                <progress aria-label={`${t('Прогресс')} ${torrent.name}`} value={percent} max={100} />
              </span>
              <small>
                <span className="transfer-status">{t(statusText[torrent.status])}</span> · {percent}%
              </small>
            </span>
            <span className="c sz transfer-size" title={size}>{size}</span>
            <span className="c sp transfer-rate" title={speed}>{speed}</span>
            <span className="c et transfer-eta" title={eta}>{eta}</span>
            <span aria-hidden="true" />
          </span>
        </button>
        {toggle !== null && (
          <button
            className="qa"
            type="button"
            disabled={pending}
            aria-label={t(actions[toggle].label)}
            title={t(actions[toggle].label)}
            onClick={() => void run(transferRequest(toggle, torrent.id))}
          >
            {toggle === 'pause' ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
          </button>
        )}
      </div>

      {selected && actionHost && createPortal(
        <div className="transfer-actions acts" data-action-torrent-id={torrent.id}>
          {toggle !== null && (
            <button
              className="primary-act"
              type="button"
              title={t(actions[toggle].label)}
              aria-label={t(actions[toggle].label)}
              disabled={pending}
              onClick={() => void run(transferRequest(toggle, torrent.id))}
            >
              {toggle === 'pause' ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
              <span>{t(actions[toggle].label)}</span>
            </button>
          )}
          <button
            className="primary-act"
            type="button"
            aria-label={t('Открыть папку загрузки')}
            title={t('Открыть папку загрузки')}
            disabled={pending}
            onClick={() => void run({ command: 'open_download_folder', args: { id: torrent.id } })}
          >
            <FolderOpen size={15} aria-hidden="true" />
            <span>{t('Открыть папку')}</span>
          </button>
          <button
            type="button"
            aria-label={t('Подробности торрента')}
            title={t('Подробности торрента')}
            disabled={pending || openingDialog}
            onClick={() => void onDetails(torrent.id)}
          >
            <Info size={15} aria-hidden="true" />
          </button>
          {(['up', 'down'] as const).map(dir => {
            const position = adjacentQueuePosition(torrent.queuePosition, dir, queueLength)
            const label = dir === 'up' ? 'Выше в очереди' : 'Ниже в очереди'
            const Icon = dir === 'up' ? ArrowUp : ArrowDown
            return (
              <button
                key={dir}
                data-queue-action={dir}
                type="button"
                title={t(label)}
                aria-label={t(label)}
                disabled={pending || position === null}
                onClick={() => position !== null && void run({ command: 'move_torrent', args: { id: torrent.id, direction: dir } })}
              >
                <Icon size={15} aria-hidden="true" />
              </button>
            )
          })}
          {(['recheck', 'remove'] as const).map(action => {
            const { label, icon: Icon } = actions[action]
            return (
              <button
                key={action}
                type="button"
                title={t(label)}
                aria-label={t(label)}
                disabled={pending || (action === 'recheck' && torrent.status === 'checking')}
                onClick={() => void run(transferRequest(action, torrent.id))}
              >
                <Icon size={15} aria-hidden="true" />
              </button>
            )
          })}
          <button
            className="danger-action del"
            type="button"
            aria-label={t('Удалить торрент и файлы')}
            title={t('Удалить торрент и файлы')}
            disabled={pending || openingDialog}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>,
        actionHost,
      )}

      {torrent.error && <p className="error">{t(torrent.error)}</p>}

      {confirmDelete && (
        <dialog
          className="add-dialog"
          ref={showConfirmation}
          aria-label={t('Удалить скачанные файлы?')}
          onClose={() => setConfirmDelete(false)}
        >
          <h2>{t('Удалить скачанные файлы?')}</h2>
          <p className="torrent-preview-name">
            {language === 'en'
              ? `Frost will remove “${torrent.name}” from the library and delete its downloaded files from disk.`
              : `Frost удалит «${torrent.name}» из библиотеки и сотрёт скачанные файлы с диска.`}
          </p>
          <div className="dialog-actions end">
            <button
              type="button"
              className="secondary"
              aria-label={t('Отмена')}
              onClick={event => event.currentTarget.closest('dialog')?.close()}
            >
              {t('Отмена')}
            </button>
            <button
              type="button"
              className="destructive"
              aria-label={t('Удалить с диска')}
              onClick={event => {
                event.currentTarget.closest('dialog')?.close()
                void run(transferRequest('deleteConfirmed', torrent.id))
              }}
            >
              {t('Удалить с диска')}
            </button>
          </div>
        </dialog>
      )}
    </li>
  )
}
