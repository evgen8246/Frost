import assert from 'node:assert/strict'
import { startEdge } from './edge-process.mjs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { webdriverCapabilities, webdriverRequest } from './webdriver.mjs'

const [binary, edge, mode, profile] = process.argv.slice(2)
assert.ok(binary && edge && ['on', 'off', 'probe'].includes(mode))
const enabled = mode === 'on'
const port = 4467
const base = `http://127.0.0.1:${port}`
process.env.FROST_EDGE_DIRECT = '1'
const driver = startEdge(edge, port, mode === 'probe' ? profile : undefined)
let launchError
driver.on('error', error => { launchError = error })
let path

function request(method, path, body) {
  return webdriverRequest(base, method, path, body)
}

try {
  let ready = false
  for (let attempt = 0; attempt < 40; attempt++) {
    if (launchError) throw launchError
    if (driver.exitCode !== null) throw new Error(`Edge WebDriver exited with ${driver.exitCode}`)
    ready = await fetch(base + '/status', { signal: AbortSignal.timeout(1000) })
      .then(response => response.ok).catch(() => false)
    if (ready) break
    await delay(250)
  }
  assert.ok(ready, 'Edge WebDriver became available')
  const session = await request('POST', '/session', { capabilities: { alwaysMatch: webdriverCapabilities(binary) } })
  path = `/session/${session.sessionId}`
  if (mode === 'probe') {
    const label = await request('POST', path + '/execute/sync', {
      script: 'return window.__TAURI_INTERNALS__?.metadata?.currentWindow?.label', args: [],
    })
    assert.equal(label, 'main')
  } else {
    const saved = await request('POST', path + '/execute/sync', {
      script: `
        const invoke = (...args) => window.__TAURI_INTERNALS__.invoke(...args);
        return invoke('get_settings').then(settings => invoke('save_settings', {
          settings: { ...settings, autostart: arguments[0] }
        })).then(() => invoke('get_settings'));
      `,
      args: [enabled],
    })
    assert.equal(saved.autostart, enabled)
  }
} finally {
  if (path) await request('DELETE', path).catch(() => {})
  if (driver.pid) {
    await promisify(execFile)('taskkill.exe', ['/PID', String(driver.pid), '/T', '/F'], { windowsHide: true }).catch(() => {})
  }
}
