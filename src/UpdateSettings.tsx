import { LoaderCircle, RefreshCw } from 'lucide-react'
import { useLocale } from './locale'
import { checkForUpdates, useUpdateStatus } from './updates'

export function UpdateSettings({ enabled, disabled, onChange, onInstall }: {
  enabled: boolean
  disabled: boolean
  onChange: (enabled: boolean) => void
  onInstall: () => void
}) {
  const { t } = useLocale()
  const status = useUpdateStatus()
  const checking = status.phase === 'checking'
  const percent = status.phase === 'downloading' ? status.percent : status.phase === 'ready' ? 100 : null

  return (
    <fieldset disabled={disabled}>
      <legend>{t('Обновления')}</legend>
      <label className="row2" htmlFor="auto-update">
        <span>{t('Обновлять Frost автоматически')}</span>
        <input
          id="auto-update"
          className="sw"
          type="checkbox"
          checked={enabled}
          aria-describedby="auto-update-hint"
          onChange={event => onChange(event.target.checked)}
        />
      </label>
      <p className="hint" id="auto-update-hint">
        {t('Проверка при запуске и раз в сутки. Установка при выходе из Frost.')}
      </p>
      <div className="row2 update-controls">
        <button
          id="check-for-updates"
          className="update-check"
          type="button"
          disabled={checking || percent !== null}
          aria-busy={checking}
          onClick={() => void checkForUpdates()}
        >
          {checking ? <LoaderCircle className="update-spinner" size={15} aria-hidden="true" />
            : <RefreshCw size={14} aria-hidden="true" />}
          {t('Проверить обновления')}
        </button>
        {percent !== null ? (
          <div className="update-progress">
            <progress max={100} value={percent} aria-label={t('Загрузка обновления')} />
            <span>{percent}%</span>
          </div>
        ) : (
          <span className="hint" role="status">
            {checking ? t('Проверка…') : status.phase === 'current' ? t('Установлена последняя версия') : ''}
          </span>
        )}
      </div>
      {status.phase === 'error' && <p className="hint update-error" role="alert">{t(status.message)}</p>}
      {status.phase === 'ready' && (
        <div className="row2 update-controls">
          <span role="status">Frost {status.version} · {t('Готово к установке')}</span>
          <button type="button" className="update-install" id="install-update" onClick={onInstall}>
            {t('Сохранить и перезапустить')}
          </button>
        </div>
      )}
    </fieldset>
  )
}
