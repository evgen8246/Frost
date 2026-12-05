import { invoke } from '@tauri-apps/api/core'
import { useEffect, useState } from 'react'
import { useLocale } from './locale'
import type { Details } from './torrentPreview'
import { formatBytes, formatEta, progressPercent, statusText, type Torrent } from './transfers'

export function TransferInspector({ torrent, detailsOpen, actionHostRef }: {
  torrent: Torrent | undefined
  detailsOpen: boolean
  actionHostRef: (element: HTMLDivElement | null) => void
}) {
  const { t, language } = useLocale()
  const id = torrent?.id
  const [files, setFiles] = useState<{ id: string; result: Details | null }>()

  useEffect(() => {
    if (!id || detailsOpen) return
    let active = true
    void invoke<Details>('get_torrent_details', { id }).then(result => {
      if (active) setFiles({ id, result })
    }).catch(() => {
      if (active) setFiles({ id, result: null })
    })
    return () => { active = false }
  }, [id, detailsOpen])

  function rate(bytes: number) {
    return `${formatBytes(bytes, language)}/${t('с')}`
  }

  const percent = torrent ? progressPercent(torrent) : 0
  const fileState = files?.id === id ? files : undefined
  const metrics = torrent ? [
    ['Скорость загрузки', rate(torrent.downloadBps)],
    ['Скорость отдачи', rate(torrent.uploadBps)],
    ['Сиды / пиры', `${torrent.seeds ?? '—'} / ${torrent.peers ?? '—'}`],
    ['Рейтинг', torrent.ratio?.toLocaleString(language, { maximumFractionDigits: 2 }) ?? '—'],
    ['Осталось', formatEta(torrent.etaSeconds, language)],
    ['Место в очереди', torrent.queuePosition === null ? '—' : (torrent.queuePosition + 1).toLocaleString(language)],
  ] : []

  return (
    <aside className="inspector" aria-label={t('Подробности торрента')} data-status={torrent?.status}>
      {torrent ? <div className="inspector-body" tabIndex={0} role="group" aria-label={t('Статистика передачи')}>
        <div className="inspector-heading">
          <span className="transfer-status">{t(statusText[torrent.status])}</span>
          <h2 title={torrent.name}>{torrent.name}</h2>
        </div>
        <div className="inspector-progress">
          <div className="inspector-completion">
            <strong>{percent}%</strong>
            <span>{formatBytes(torrent.downloadedBytes, language)} {t('из')} {formatBytes(torrent.totalBytes, language)}</span>
          </div>
          <progress value={percent} max={100} aria-label={t('Прогресс')} />
        </div>
        <dl className="inspector-metrics">
          {metrics.map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}
        </dl>
        <section className="inspector-files">
          <h3>{t('Файлы')}</h3>
          {fileState?.result ? (
            <ul>{fileState.result.files.map(file => <li key={file.index}>
              <span title={file.path}>{file.path}</span><span>{formatBytes(file.sizeBytes, language)}</span>
            </li>)}</ul>
          ) : <p>{t(fileState ? 'Не удалось получить список файлов.' : 'Загружаю список файлов…')}</p>}
        </section>
      </div> : <p className="inspector-empty">{t('Выберите торрент, чтобы увидеть подробности')}</p>}
      <div className="inspector-actions" ref={actionHostRef} />
    </aside>
  )
}
