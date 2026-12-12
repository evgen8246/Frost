import { GlassCustomizer } from './GlassCustomizer'
import { open } from '@tauri-apps/plugin-dialog'
import { invoke } from '@tauri-apps/api/core'
import { Check, ChevronDown, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { saveQueueSettings, type QueueFields, type Settings } from './queueSettings'
import { defaultAppearance, useLocale, type Appearance, type Language } from './locale'
import { ACCENTS, type UiPrefs } from './uiPrefs'

const preferenceLabels = {
  compact: 'Компактный список',
  liveChart: 'Визуализация графика загрузки',
  snow: 'Анимация снега',
  hideTags: 'Скрыть блок «Метки»',
  hideInspectorTags: 'Скрыть блок «Метки в подробной информации»',
  hideTraffic: 'Скрыть блок «Приём / Отдача»',
  hideLimit: 'Скрыть переключатель ограничения скорости',
}
type PreferenceKey = keyof typeof preferenceLabels

export function QueueSettingsDialog({
  theme,
  uiPrefs,
  onSelectTheme,
  onUiPrefs,
  onAppearance,
  onClose,
}: {
  theme: 'light' | 'dark'
  uiPrefs: UiPrefs
  onSelectTheme: (next: 'light' | 'dark') => void
  onUiPrefs: (next: UiPrefs) => void
  onAppearance: (appearance: Appearance) => void
  onClose: () => void
}) {
  const { language, t } = useLocale()
  const [appearance, setAppearance] = useState<Appearance>(defaultAppearance)
  const initialThemeRef = useRef(theme)
  const initialPrefsRef = useRef(uiPrefs)
  const dialog = useRef<HTMLDialogElement>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [fields, setFields] = useState<QueueFields>({
    maxActiveDownloads: '',
    downloadLimitKib: '',
    uploadLimitKib: '',
  })
  const [langMenuOpen, setLangMenuOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const element = dialog.current!
    let active = true
    element.showModal()
    void invoke<Settings>('get_settings')
      .then(current => {
        if (!active) return
        setSettings(current)
        setAppearance({ language: current.language, opacity: current.opacity })
        setFields({
          maxActiveDownloads: String(current.maxActiveDownloads),
          downloadLimitKib: String(current.downloadLimitBps / 1024),
          uploadLimitKib: String(current.uploadLimitBps / 1024),
          autostart: current.autostart,
          notifications: current.notifications,
        })
      })
      .catch(cause => {
        if (active) setError(typeof cause === 'string' ? cause : 'Не удалось загрузить настройки очереди.')
      })
    return () => {
      active = false
      element.close()
    }
  }, [])

  async function chooseDownloadFolder() {
    setError('')
    try {
      const directory = await open({
        directory: true,
        multiple: false,
        defaultPath: fields.downloadDir ?? settings?.downloadDir,
      })
      if (directory) setFields(current => ({ ...current, downloadDir: directory }))
    } catch {
      setError('Не удалось выбрать папку.')
    }
  }

  async function save() {
    if (!settings || saving) return
    setSaving(true)
    setError('')
    try {
      await saveQueueSettings(settings, fields, { ...appearance, theme })
      onAppearance(appearance)
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : typeof cause === 'string' ? cause : 'Не удалось сохранить настройки очереди.')
    } finally {
      setSaving(false)
    }
  }

  function previewAppearance(next: Appearance) {
    setAppearance(next)
    onAppearance(next)
  }

  function cancel() {
    if (settings) onAppearance({ language: settings.language, opacity: settings.opacity })
    if (theme !== initialThemeRef.current) onSelectTheme(initialThemeRef.current)
    onUiPrefs(initialPrefsRef.current)
    onClose()
  }

  function preferenceSwitch(key: PreferenceKey) {
    const label = t(preferenceLabels[key])
    return (
      <div className="row2">
        <span>{label}</span>
        <button
          type="button"
          className="sw"
          role="switch"
          aria-checked={uiPrefs[key]}
          aria-label={label}
          onClick={() => onUiPrefs({ ...uiPrefs, [key]: !uiPrefs[key] })}
        />
      </div>
    )
  }

  function toggleGlassOnly() {
    const nextValue = !uiPrefs.glassOnly
    onUiPrefs({ ...uiPrefs, glassOnly: nextValue })
    previewAppearance({ ...appearance, opacity: nextValue ? 0.70 : 1 })
  }

  const maxActiveNum = Math.max(1, Number.parseInt(fields.maxActiveDownloads || '1', 10) || 1)

  return (
    <dialog
      ref={dialog}
      id="setDlg"
      className="add-dialog queue-settings"
      aria-labelledby="setT"
      onClick={event => {
        const target = event.target as HTMLElement
        if (target === dialog.current && !saving) {
          setLangMenuOpen(false)
          cancel()
          return
        }
        if (!target.closest('#langDd')) setLangMenuOpen(false)
      }}
      onCancel={event => {
        event.preventDefault()
        if (langMenuOpen) {
          setLangMenuOpen(false)
          return
        }
        if (!saving) cancel()
      }}
    >
      <h2 id="setT">
        <span>{t('Настройки')}</span>
        <button
          type="button"
          className="x"
          id="setX"
          style={{ display: 'grid' }}
          disabled={saving}
          aria-label={t('Закрыть')}
          onClick={cancel}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </h2>
      <form onSubmit={event => { event.preventDefault(); void save() }}>
        <fieldset disabled={!settings || saving}>
          <legend>{t('Оформление')}</legend>

          <div className="row2">
            <label htmlFor="appearance-language">{t('Язык')}</label>
            <div className={`dd${langMenuOpen ? ' open' : ''}`} id="langDd">
              <select
                id="appearance-language"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                value={appearance.language}
                onChange={event => previewAppearance({ ...appearance, language: event.target.value as Language })}
              >
                <option value="ru" lang="ru">Русский</option>
                <option value="en" lang="en">English</option>
              </select>
              <button
                type="button"
                className="dd-btn"
                id="langBtn"
                aria-haspopup="listbox"
                aria-expanded={langMenuOpen}
                aria-label={t('Язык')}
                onClick={() => setLangMenuOpen(open => !open)}
              >
                <span>{appearance.language === 'en' ? 'English' : 'Русский'}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              <div className="dd-menu" id="langMenu" role="listbox" hidden={!langMenuOpen}>
                {([
                  ['ru', 'Русский'],
                  ['en', 'English'],
                ] as const).map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    className="dd-opt"
                    role="option"
                    aria-selected={appearance.language === code}
                    onClick={() => {
                      previewAppearance({ ...appearance, language: code })
                      setLangMenuOpen(false)
                    }}
                  >
                    <span>{label}</span>
                    <Check size={13} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="row2">
            <span>{t('Тёмная тема')}</span>
            <button
              type="button"
              id="darkSw"
              className="sw"
              role="switch"
              aria-checked={theme === 'dark'}
              aria-label={t('Тёмная тема')}
              onClick={() => onSelectTheme(theme === 'dark' ? 'light' : 'dark')}
            />
          </div>

          <div className="row2">
            <span>{t('Акцентный цвет')}</span>
            <div className="acc" id="accSeg">
              {ACCENTS.map(([c1, c2], idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-pressed={uiPrefs.accent === idx}
                  aria-label={`${language === 'en' ? 'Accent ' : 'Акцент '}${idx + 1}`}
                  style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
                  onClick={() => onUiPrefs({ ...uiPrefs, accent: idx })}
                />
              ))}
            </div>
          </div>

          {preferenceSwitch('compact')}

          {preferenceSwitch('liveChart')}

          {preferenceSwitch('snow')}

          <div className="row2">
            <span>{t('Frosted Glass')}</span>
            <button
              type="button"
              id="glassOnlySw"
              className="sw"
              role="switch"
              aria-checked={uiPrefs.glassOnly}
              aria-label={t('Frosted Glass')}
              onClick={toggleGlassOnly}
            />
          </div>

          {uiPrefs.glassOnly && <GlassCustomizer theme={theme} uiPrefs={uiPrefs} onUiPrefs={onUiPrefs} />}
        </fieldset>

        <fieldset disabled={!settings || saving}>
          <legend>{t('Боковое меню')}</legend>
          {preferenceSwitch('hideTags')}
          {preferenceSwitch('hideInspectorTags')}
          {preferenceSwitch('hideTraffic')}
          {preferenceSwitch('hideLimit')}
        </fieldset>

        <fieldset disabled={!settings || saving}>
          <legend>{t('Загрузки')}</legend>
          <div className="destination">
            <div>
              <strong>{t('Папка загрузок по умолчанию')}</strong>
              <div title={fields.downloadDir ?? settings?.downloadDir}>
                {fields.downloadDir ?? settings?.downloadDir}
              </div>
            </div>
            <button className="secondary" type="button" onClick={() => void chooseDownloadFolder()}>
              {t('Выбрать папку')}
            </button>
          </div>
          <div className="row2">
            <label htmlFor="max-active-downloads">{t('Одновременных загрузок')}</label>
            <div className="step">
              <button
                type="button"
                aria-label={t('Меньше')}
                onClick={() => setFields({ ...fields, maxActiveDownloads: String(Math.max(1, maxActiveNum - 1)) })}
              >
                −
              </button>
              <input
                id="max-active-downloads"
                type="number"
                min="1"
                max="4294967295"
                step="1"
                required
                value={fields.maxActiveDownloads}
                onChange={event => setFields({ ...fields, maxActiveDownloads: event.target.value })}
              />
              <button
                type="button"
                aria-label={t('Больше')}
                onClick={() => setFields({ ...fields, maxActiveDownloads: String(maxActiveNum + 1) })}
              >
                +
              </button>
            </div>
          </div>
          <div className="row2">
            <label htmlFor="download-limit-kib">{t('Загрузка, КиБ/с')}</label>
            <input
              id="download-limit-kib"
              className="num"
              type="number"
              min="0"
              step="any"
              required
              aria-describedby="speed-hint"
              value={fields.downloadLimitKib}
              onChange={event => setFields({ ...fields, downloadLimitKib: event.target.value })}
            />
          </div>
          <div className="row2">
            <label htmlFor="upload-limit-kib">{t('Отдача, КиБ/с')}</label>
            <input
              id="upload-limit-kib"
              className="num"
              type="number"
              min="0"
              step="any"
              required
              aria-describedby="speed-hint"
              value={fields.uploadLimitKib}
              onChange={event => setFields({ ...fields, uploadLimitKib: event.target.value })}
            />
          </div>
          <p id="speed-hint" className="hint">{t('Минимальная скорость с ограничением — 16 КиБ/с.')}</p>
        </fieldset>

        <fieldset disabled={!settings || saving}>
          <legend>{t('Работа в фоне')}</legend>
          <label className="row2" htmlFor="autostart">
            <span>{t('Запускать Frost в трее при входе в Windows')}</span>
            <input
              id="autostart"
              className="sw"
              type="checkbox"
              checked={fields.autostart ?? false}
              onChange={event => setFields({ ...fields, autostart: event.target.checked })}
            />
          </label>
          <label className="row2" htmlFor="notifications">
            <span>{t('Уведомлять о завершении загрузки')}</span>
            <input
              id="notifications"
              className="sw"
              type="checkbox"
              checked={fields.notifications ?? false}
              onChange={event => setFields({ ...fields, notifications: event.target.checked })}
            />
          </label>
        </fieldset>

        <p className="hint" style={{ textAlign: 'center', opacity: 0.75 }}>Project by evgen8246</p>
        {error && <p className="error" role="alert">{t(error)}</p>}
        <div className="dialog-actions end">
          <button type="button" className="secondary" disabled={saving} onClick={cancel}>
            {t('Отмена')}
          </button>
          <button id="save-queue-settings" type="submit" className="add go" disabled={!settings || saving}>
            {t('Сохранить')}
          </button>
        </div>
      </form>
    </dialog>
  )
}
