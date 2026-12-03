import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { execFile } from 'node:child_process'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { promisify } from 'node:util'
import { startSwarm } from './swarm.mjs'
import { webdriverCapabilities } from './webdriver.mjs'
import { verifyNativeNotification } from './windows-tray.mjs'

const binary = resolve(process.argv[2] ?? 'src-tauri/target/debug/frost.exe')
const profile = await (async () => {
  const supplied = process.argv[3]
  if (supplied) return resolve(supplied)
  const { mkdtemp } = await import('node:fs/promises')
  return mkdtemp(join(tmpdir(), 'frost-i13-'))
})()
const edgeDirect = process.env.FROST_EDGE_DIRECT === '1'
const driverBinary = edgeDirect
  ? process.env.FROST_EDGE_DRIVER
  : process.env.FROST_TAURI_DRIVER ?? 'tauri-driver'
const driverPort = Number(process.env.FROST_I13_DRIVER_PORT ?? 4450)
const nativePort = Number(process.env.FROST_I13_NATIVE_PORT ?? 4451)
const driverUrl = `http://127.0.0.1:${driverPort}`
const runFile = promisify(execFile)
const trayScript = fileURLToPath(new URL('./tray.ps1', import.meta.url))
const profileHash = (() => {
  const prime = 0x100000001b3n
  let hash = 0xcbf29ce484222325n
  for (const byte of Buffer.from(profile, 'utf8')) hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * prime)
  return hash.toString(16).padStart(16, '0')
})()
const qaRunKey = `HKCU\\Software\\Frost\\QA\\${profileHash}\\Run`
const qaToastKey = `HKCU\\Software\\Classes\\AppUserModelId\\app.frost.torrent.qa.${profileHash}`

process.env.FROST_PROFILE_DIR = profile
await mkdir(profile, { recursive: true })

async function regQuery(key, value) {
  try {
    const { stdout } = await runFile('reg.exe', ['query', key, '/v', value], { windowsHide: true, encoding: 'utf8' })
    const line = stdout.split(/\r?\n/).find(row => row.includes(value) && row.includes('REG_SZ'))
    return line?.match(/REG_SZ\s+(.+)$/i)?.[1]?.trim() ?? null
  } catch (error) {
    if (error.code === 1) return null
    throw error
  }
}

async function deleteTestKey(key) {
  try {
    await runFile('reg.exe', ['delete', key, '/f'], { windowsHide: true, encoding: 'utf8' })
  } catch (error) {
    if (error.code !== 1) throw error
  }
}

async function command(method, path, body) {
  const response = await fetch(driverUrl + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(`WebDriver ${method} ${path}: ${data.value?.message ?? response.status}`)
  return data.value
}

async function waitUntil(check, description, timeout = 30_000) {
  const deadline = Date.now() + timeout
  do {
    const value = await check()
    if (value) return value
    await delay(150)
  } while (Date.now() < deadline)
  assert.fail(description)
}

const driverArgs = edgeDirect
  ? [`--port=${driverPort}`, '--host=127.0.0.1']
  : ['--port', String(driverPort), '--native-port', String(nativePort)]
if (!edgeDirect && process.env.FROST_EDGE_DRIVER) driverArgs.push('--native-driver', process.env.FROST_EDGE_DRIVER)
const driver = spawn(driverBinary, driverArgs, {
  env: { ...process.env, FROST_PROFILE_DIR: profile, TAURI_WEBVIEW_AUTOMATION: 'true', TAURI_AUTOMATION: 'true' },
  windowsHide: true,
  stdio: 'ignore',
})
let sessionPath
let invoke
let execute
let firstSwarm
let secondSwarm
let firstMetadata
let secondMetadata
let addedIds = []
let originalSettings

async function openSession(args = []) {
  const session = await command('POST', '/session', {
    capabilities: { alwaysMatch: webdriverCapabilities(binary, args) },
  })
  sessionPath = `/session/${session.sessionId}`
  execute = (script, ...values) => command('POST', sessionPath + '/execute/sync', { script, args: values })
  await waitUntil(() => execute('return Boolean(window.__TAURI_INTERNALS__)'), 'QA Frost WebView initialized')
  invoke = (name, argsValue = {}) => execute(
    'return window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1])', name, argsValue,
  )
  return execute
}

async function closeSession() {
  if (!sessionPath) return
  const closing = sessionPath
  sessionPath = undefined
  await command('DELETE', closing)
  await waitUntil(async () => !(await profileProcess()).running, 'isolated Frost process stopped')
}

async function profileProcess() {
  const args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', trayScript,
    '-Binary', binary, '-Profile', profile]
  const { stdout } = await runFile('powershell.exe', args, { windowsHide: true, timeout: 12_000, encoding: 'utf8' })
  return JSON.parse(stdout)
}

async function settingsDialog() {
  await execute('document.getElementById("queue-settings").click()')
  await waitUntil(() => execute('return document.querySelector("dialog[open] #autostart:enabled") !== null'),
    'background settings are ready')
}

async function saveBackgroundSettings({ autostart, notifications }) {
  await settingsDialog()
  await execute(`
    for (const [id, checked] of Object.entries(arguments[0])) {
      const input = document.getElementById(id);
      if (!input || input.disabled) throw new Error(id + ' is not available');
      if (input.checked !== checked) input.click();
    }
  `, { autostart, notifications })
  await execute('document.getElementById("save-queue-settings").click()')
  await waitUntil(() => execute('return !document.querySelector("dialog[open]")'), 'background settings saved')
  await waitUntil(async () => {
    const settings = await invoke('get_settings')
    return settings.autostart === autostart && settings.notifications === notifications
  }, 'background settings persisted')
}

async function installCompletionListener() {
  await execute(`
    window.__frostCompletionIds = [];
    const callback = window.__TAURI_INTERNALS__.transformCallback(event => {
      window.__frostCompletionIds.push(event.payload);
    });
    return window.__TAURI_INTERNALS__.invoke('plugin:event|listen', {
      event: 'frost://completion-notified', target: { kind: 'Any' }, handler: callback,
    });
  `)
}

async function visible() {
  return invoke('plugin:window|is_visible', { label: 'main' })
}

async function addHeldSwarm(swarm) {
  const metadata = join(profile, `${swarm.name}.torrent`)
  await writeFile(metadata, swarm.torrent)
  await invoke('add_torrent', { path: metadata })
  addedIds.push(swarm.id)
  await waitUntil(() => swarm.counters.pieceRequests[1] > 0, `${swarm.name} reached its held piece`)
  return metadata
}

async function finishHeldSwarm(swarm) {
  await invoke('plugin:window|hide', { label: 'main' })
  await waitUntil(async () => !(await visible()), 'Frost window hid before torrent completion')
  swarm.releaseSecondPiece()
  await waitUntil(async () => (await invoke('list_torrents')).some(row =>
    row.id === swarm.id && row.status === 'seeding'), `${swarm.name} completed in the background`)
}

await deleteTestKey(qaRunKey)
await deleteTestKey(qaToastKey)
try {
  await waitUntil(async () => {
    try { return (await fetch(driverUrl + '/status')).ok } catch { return false }
  }, 'isolated tauri-driver became available', 20_000)

  execute = await openSession()
  originalSettings = await invoke('get_settings')
  assert.equal(originalSettings.autostart, false, 'fresh QA profile starts without autostart')
  await saveBackgroundSettings({ autostart: true, notifications: true })
  const registered = await regQuery(qaRunKey, 'Frost')
  assert.equal(registered, `"${binary}" --background`, 'M17: only the isolated QA Run key contains Frost startup')

  await closeSession()
  execute = await openSession(['--background'])
  assert.equal(await visible(), false, 'M17: the registered background argument starts hidden')
  await invoke('qa_tray_action', { action: 'open' })
  await waitUntil(visible, 'M17: Frost can be opened from its tray action')
  await closeSession()
  execute = await openSession()

  await installCompletionListener()
  firstSwarm = await startSwarm({ holdSecondPiece: true })
  firstMetadata = await addHeldSwarm(firstSwarm)
  await finishHeldSwarm(firstSwarm)
  await waitUntil(() => execute('return window.__frostCompletionIds.includes(arguments[0])', firstSwarm.id),
    'M18: enabled background completion emitted one successful toast event')
  if (process.env.FROST_CHECK_NATIVE_TOAST === '1') await verifyNativeNotification(firstSwarm.name)
  await delay(1_400)
  assert.equal(await execute('return window.__frostCompletionIds.filter(id => id === arguments[0]).length', firstSwarm.id), 1,
    'M18: a completion sends only one notification')
  assert.equal(await regQuery(qaToastKey, 'DisplayName'), 'Frost', 'M18: the QA toast source was registered')

  await invoke('qa_tray_action', { action: 'open' })
  await waitUntil(visible, 'tray action restored the window after notification')
  await closeSession()
  execute = await openSession()
  await installCompletionListener()
  await waitUntil(async () => (await invoke('list_torrents')).some(row =>
    row.id === firstSwarm.id && row.status === 'seeding'), 'M18: completed torrent restored after restart')
  await delay(1_500)
  await invoke('plugin:window|hide', { label: 'main' })
  await delay(1_500)
  assert.equal(await execute('return window.__frostCompletionIds.filter(id => id === arguments[0]).length', firstSwarm.id), 0,
    'M18: restoring an already completed torrent does not repeat its notification')

  await invoke('qa_tray_action', { action: 'open' })
  await waitUntil(visible, 'window opened before disabling notifications')
  await saveBackgroundSettings({ autostart: true, notifications: false })
  secondSwarm = await startSwarm({ holdSecondPiece: true })
  secondMetadata = await addHeldSwarm(secondSwarm)
  await finishHeldSwarm(secondSwarm)
  await delay(1_500)
  assert.equal(await execute('return window.__frostCompletionIds.filter(id => id === arguments[0]).length', secondSwarm.id), 0,
    'M18: disabled notifications do not emit a toast event')

  await invoke('qa_tray_action', { action: 'open' })
  await waitUntil(visible, 'window opened before disabling autostart')
  await saveBackgroundSettings({ autostart: false, notifications: false })
  assert.equal(await regQuery(qaRunKey, 'Frost'), null, 'M17: disabling autostart removes the isolated QA Run value')
  assert.equal((await invoke('get_settings')).autostart, false)

  for (const id of addedIds) await invoke('remove_torrent', { id, deleteFiles: true }).catch(() => {})
  addedIds = []
  console.log('M17: isolated Run registration, --background startup, tray open, and disable path verified without signing out.')
  console.log('M18: enabled, disabled, and post-restart completion notification events verified.')
  if (process.env.FROST_CHECK_NATIVE_TOAST !== '1') {
    console.log(`The native toast appearance remains open. QA profile: ${profile}`)
  }
} finally {
  if (invoke && originalSettings) {
    for (const id of addedIds) await invoke('remove_torrent', { id, deleteFiles: true }).catch(() => {})
    await invoke('save_settings', { settings: originalSettings }).catch(() => {})
  }
  await closeSession().catch(() => {})
  await firstSwarm?.close()
  await secondSwarm?.close()
  if (firstMetadata) await unlink(firstMetadata).catch(() => {})
  if (secondMetadata) await unlink(secondMetadata).catch(() => {})
  await deleteTestKey(qaRunKey).catch(() => {})
  await deleteTestKey(qaToastKey).catch(() => {})
  if (edgeDirect && driver.pid) {
    await runFile('taskkill.exe', ['/PID', String(driver.pid), '/T', '/F'], { windowsHide: true }).catch(() => {})
  } else {
    driver.kill()
  }
}
