import { useLocale } from './locale'
import { defaultGlassStyle, type GlassStyle, type UiPrefs } from './uiPrefs'
import type { Theme } from './useWindowAppearance'

interface Props {
  theme: Theme
  uiPrefs: UiPrefs
  onUiPrefs: (next: UiPrefs) => void
}

export function GlassCustomizer({ theme, uiPrefs, onUiPrefs }: Props) {
  const { t } = useLocale()
  const glassKey = theme === 'light' ? 'glassLight' : 'glassDark'
  const glass = uiPrefs[glassKey]

  function updateGlass<K extends keyof GlassStyle>(key: K, value: GlassStyle[K]) {
    onUiPrefs({
      ...uiPrefs,
      [glassKey]: { ...glass, [key]: value },
    })
  }

  function resetGlass() {
    onUiPrefs({
      ...uiPrefs,
      [glassKey]: defaultGlassStyle(theme),
    })
  }

  return (
    <div className="glass-customizer">
      <div className="gc-row">
        <div className="gc-head"><span>{t('Непрозрачность окна')}</span><b>{glass.winOpacity}%</b></div>
        <input type="range" min={0} max={100} step={1} value={glass.winOpacity} onChange={e => updateGlass('winOpacity', e.currentTarget.valueAsNumber)} />
      </div>
      <div className="gc-row">
        <div className="gc-head"><span>{t('Матовость (зернистость)')}</span><b>{glass.grain}%</b></div>
        <input type="range" min={0} max={15} step={0.2} value={glass.grain} onChange={e => updateGlass('grain', e.currentTarget.valueAsNumber)} />
      </div>
      <div className="gc-colors">
        <label className="gc-color"><span>{t('Фон окна')}</span><input type="color" value={glass.winTint} onChange={e => updateGlass('winTint', e.currentTarget.value)} /></label>
        <label className="gc-color"><span>{t('Панели')}</span><input type="color" value={glass.panelTint} onChange={e => updateGlass('panelTint', e.currentTarget.value)} /></label>
        <label className="gc-color"><span>{t('Акцент 1')}</span><input type="color" value={glass.accent1} onChange={e => updateGlass('accent1', e.currentTarget.value)} /></label>
        <label className="gc-color"><span>{t('Акцент 2')}</span><input type="color" value={glass.accent2} onChange={e => updateGlass('accent2', e.currentTarget.value)} /></label>
      </div>
      <button type="button" className="secondary gc-reset" onClick={resetGlass}>
        {t('Сбросить')}
      </button>
    </div>
  )
}
