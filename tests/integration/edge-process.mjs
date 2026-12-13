import { spawn } from 'node:child_process'
import { isAbsolute } from 'node:path'

// The installed client needs its own profile, never the test runner's scenario
// switches, temporary certificate credentials or previous WebView overrides.
export function edgeEnvironment(profile, source = process.env) {
  const env = Object.fromEntries(Object.entries(source).filter(([key]) =>
    !/^(?:FROST_|WEBVIEW2_(?:ADDITIONAL_BROWSER_ARGUMENTS|USER_DATA_FOLDER)$|TAURI_(?:WEBVIEW_)?AUTOMATION$)/i.test(key)))
  if (profile !== undefined) {
    if (!isAbsolute(profile)) throw new Error('Expected an absolute Frost profile')
    env.FROST_PROFILE_DIR = profile
  }
  return { ...env, TAURI_WEBVIEW_AUTOMATION: 'true', TAURI_AUTOMATION: 'true' }
}

export function startEdge(edge, port, profile) {
  return spawn(edge, [`--port=${port}`, '--host=127.0.0.1'], {
    env: edgeEnvironment(profile), windowsHide: true, stdio: 'inherit',
  })
}
