import { invoke } from '@tauri-apps/api/core'
import { nextSpeedLimits, type Settings } from './queueSettings'
import type { UiPrefs } from './uiPrefs'

export function createSpeedLimitSwitch({
  settingsSnapshot,
  lastLimits,
  setLastLimits,
  requestLimits,
  refreshSettingsSnapshot,
  setError,
}: {
  settingsSnapshot: Settings | null
  lastLimits: UiPrefs['lastLimits']
  setLastLimits: (limits: NonNullable<UiPrefs['lastLimits']>) => void
  requestLimits: () => void
  refreshSettingsSnapshot: () => Promise<void>
  setError: (message: string) => void
}) {
  return async function toggleSpeedLimitSwitch() {
    if (!settingsSnapshot) return
    const next = nextSpeedLimits(settingsSnapshot, lastLimits)
    if (!next) {
      requestLimits()
      return
    }
    try {
      await invoke('set_speed_limits', next.limits)
      const remembered = next.remembered
      if (remembered) setLastLimits(remembered)
      await refreshSettingsSnapshot()
    } catch (cause) {
      setError(typeof cause === 'string' ? cause : 'Не удалось выполнить действие.')
    }
  }
}
