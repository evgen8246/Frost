import { useLocale } from './locale'
import type { Settings } from './queueSettings'
import { Sparkline } from './Sparkline'
import type { TransferSnapshot } from './transferSnapshot'
import { formatBytes } from './transfers'

interface TransferTrafficPanelProps {
  stats: TransferSnapshot['stats'] | null
  downloadHistory: number[]
  uploadHistory: number[]
  liveChart: boolean
  settings: Settings | null
  onToggleLimit: () => Promise<void>
}

export function TransferTrafficPanel({
  stats, downloadHistory, uploadHistory, liveChart, settings, onToggleLimit,
}: TransferTrafficPanelProps) {
  const { language, t } = useLocale()
  const limitsActive = Boolean(
    settings && (settings.downloadLimitBps > 0 || settings.uploadLimitBps > 0),
  )
  const limitSummary = settings && limitsActive
    ? [
        settings.downloadLimitBps > 0
          ? `↓ ${Math.round(settings.downloadLimitBps / 1024)}`
          : null,
        settings.uploadLimitBps > 0
          ? `↑ ${Math.round(settings.uploadLimitBps / 1024)}`
          : null,
      ]
        .filter(Boolean)
        .join(' · ') + ` ${t('КиБ/с')}`
    : t('не задан')

  return (
    <>
      {stats && (
        <section className="tr session-speeds" id="trBox" aria-label={t('Общая статистика')}>
          <div>
            <span>{t('Приём')}</span>
            <b>↓ {formatBytes(stats.downloadBps, language)}/{t('с')}</b>
          </div>
          <div>
            <span>{t('Отдача')}</span>
            <b>↑ {formatBytes(stats.uploadBps, language)}/{t('с')}</b>
          </div>
          {liveChart && (
            <Sparkline
              width={180}
              height={38}
              series={[
                { values: downloadHistory, color: 'var(--a)' },
                { values: uploadHistory, color: '#30d158' },
              ]}
            />
          )}
        </section>
      )}

      <div className="tr" id="limBox">
        <div className="lim">
          <span id="limL">
            {t('Лимит')}
            <b>{limitSummary}</b>
          </span>
          <button
            type="button"
            className="sw"
            id="limSw"
            role="switch"
            aria-checked={limitsActive}
            aria-label={t('Ограничить скорость')}
            title={t('Ограничить скорость')}
            onClick={() => void onToggleLimit()}
          />
        </div>
      </div>
    </>
  )
}
