import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { startSwarm } from './swarm.mjs'
import { useNativeTray } from './windows-tray.mjs'
import { webdriverCapabilities, webdriverRequest } from './webdriver.mjs'

const binary = resolve(process.argv[2] ?? 'src-tauri/target/debug/frost.exe')
const profile = process.argv[3]
const driver = process.env.FROST_WEBDRIVER_URL ?? 'http://127.0.0.1:4444'
const trayScript = fileURLToPath(new URL('./tray.ps1', import.meta.url))
const runFile = promisify(execFile)
if (!profile) throw new Error('Usage: node tests/integration/appearance.smoke.mjs <frost.exe> <isolated-profile>')
await mkdir(resolve(profile), { recursive: true })

function command(method, path, body) {
  return webdriverRequest(driver, method, path, body)
}

async function waitUntil(check, description, timeout = 25_000) {
  const deadline = Date.now() + timeout
  do {
    const value = await check()
    if (value) return value
    await delay(150)
  } while (Date.now() < deadline)
  assert.fail(description)
}

async function tray() {
  const args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', trayScript,
    '-Binary', binary, '-Profile', resolve(profile)]
  const { stdout } = await runFile('powershell.exe', args, { windowsHide: true, timeout: 12_000, encoding: 'utf8' })
  return JSON.parse(stdout)
}

let sessionPath
let invoke
async function openSession() {
  const session = await command('POST', '/session', {
    capabilities: { alwaysMatch: webdriverCapabilities(binary) },
  })
  sessionPath = `/session/${session.sessionId}`
  const execute = (script, ...args) => command('POST', sessionPath + '/execute/sync', { script, args })
  await waitUntil(() => execute('return Boolean(window.__TAURI_INTERNALS__)'), 'Tauri IPC became available')
  invoke = (name, args = {}) => execute(
    'return window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1])', name, args,
  )
  await waitUntil(() => execute('return Boolean(document.querySelector("#queue-settings"))'),
    'library settings button became available')
  return execute
}

let execute
let originalSettings
let swarm
let metadata
let torrentAdded = false
try {
  execute = await openSession()
  originalSettings = await invoke('get_settings')
  assert.equal(await execute('return document.querySelector("h1")?.textContent'), 'Все торренты')
  if (process.env.FROST_REAL_TRAY === '1') await useNativeTray('Выйти из приложения', true)
  const pressKey = key => execute(`
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {
      key: arguments[0], bubbles: true, cancelable: true,
    }));
  `, key)
  const rail = () => execute("return document.body.classList.contains('rail')")
  const initialRail = await rail()
  await pressKey('/')
  assert.equal(await execute("return document.activeElement.matches('#srch input')"), true)
  await pressKey('[')
  assert.equal(await rail(), initialRail, 'typing in search does not toggle the sidebar')
  await pressKey('Escape')
  assert.equal(await execute("return document.activeElement.matches('#srch input')"), false)
  await pressKey('[')
  await waitUntil(async () => (await rail()) !== initialRail, 'shortcut toggled sidebar')
  await pressKey('[')
  await waitUntil(async () => (await rail()) === initialRail, 'shortcut restored sidebar')
  const initialSurface = await execute(`
    return getComputedStyle(document.querySelector('.shell')).backgroundColor;
  `)

  await execute('document.getElementById("queue-settings").click()')
  await waitUntil(() => execute('return document.querySelector("dialog[open] #glassOnlySw:enabled") !== null'),
    'appearance controls opened in settings')
  assert.equal(await execute('return document.querySelector("#appearance-language").value'), originalSettings.language)
  const previewAppearance = () => execute(`
    const language = document.querySelector('#appearance-language');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(language, 'en');
    language.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('#glassOnlySw').click();
  `)
  await previewAppearance()
  await waitUntil(() => execute('return document.querySelector("h1")?.textContent === "All torrents"'),
    'language preview applied')
  await execute('document.getElementById("setX").click()')
  await waitUntil(() => execute('return !document.querySelector("dialog[open]")'), 'settings dialog closed after saving')
  await waitUntil(async () => {
    const settings = await invoke('get_settings')
    return settings.language === 'en' && Math.abs(settings.opacity - 0.70) < 0.001
  }, 'appearance settings were persisted')
  await waitUntil(() => execute('return document.querySelector("h1")?.textContent === "All torrents"'),
    'main window changed to English')
  const appearance = await execute(`
    return {
      variable: getComputedStyle(document.documentElement).getPropertyValue('--frost-opacity').trim(),
      surface: getComputedStyle(document.querySelector('.shell')).backgroundColor,
      opaque: matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)').matches,
    };
  `)
  assert.ok(Math.abs(Number(appearance.variable) - 0.70) < 0.001, 'M25: glass-only opacity reached the rendered app')
  if (appearance.opaque) assert.equal(appearance.surface, initialSurface, 'M25: system fallback kept the surface opaque')
  else assert.notEqual(appearance.surface, initialSurface, 'M25: opacity changed a visible surface')
  await execute('document.querySelector(\'.theme-toggle button[aria-label="Light theme"]\').click()')
  await waitUntil(() => execute('return document.documentElement.dataset.theme === "light"'),
    'light theme was applied')
  await waitUntil(async () => (await invoke('get_settings')).theme === 'light',
    'light theme was persisted')

  await execute('document.getElementById("queue-settings").click()')
  await waitUntil(() => execute('return document.querySelector("dialog[open] h2")?.textContent === "Settings"'),
    'M26: settings dialog is localized')
  await waitUntil(() => execute('return document.querySelector("#appearance-language:enabled") !== null'),
    'saved appearance fields became available')
  assert.equal(await execute('return document.querySelector("#appearance-language").value'), 'en')
  assert.equal(await execute('return document.querySelector("label[for=appearance-language]")?.textContent'), 'Language')
  assert.equal(await execute('return document.querySelector("label[for=max-active-downloads]")?.textContent'), 'Simultaneous downloads')
  assert.equal(await execute('return document.querySelector("label[for=download-limit-kib]")?.textContent'), 'Download, KiB/s')
  assert.match(await execute('return document.querySelector("dialog[open]").textContent'), /Frost · Version \d+\.\d+\.\d+/)
  assert.equal(await execute('return document.querySelector("#darkSw").getAttribute("aria-label")'), 'Dark theme')
  for (const theme of ['dark', 'light']) {
    await execute('document.querySelector("#darkSw").click()')
    await waitUntil(() => execute(`
      return ['darkSw', 'themeBtn'].every(id =>
        document.getElementById(id).getAttribute('aria-checked') === arguments[0])
    `, String(theme === 'dark')), `both switches reflect the ${theme} theme`)
    await waitUntil(async () => (await invoke('get_settings')).theme === theme,
      `settings switch persisted the ${theme} theme`)
  }
  if (process.env.FROST_CHECK_UPDATES_ONLINE === '1') {
    await execute(`
      const button = document.getElementById('check-for-updates');
      const observer = new MutationObserver(() => {
        if (!button.querySelector('.update-spinner')) return;
        button.dataset.sawSpinner = 'true';
        observer.disconnect();
      });
      observer.observe(button, { childList: true, subtree: true });
      button.click();
    `);
    await waitUntil(() => execute('return document.querySelector("#check-for-updates").dataset.sawSpinner'),
      'update check entered the loading state')
    const result = await waitUntil(() => execute(`
      const button = document.getElementById('check-for-updates');
      if (button.getAttribute('aria-busy') === 'true') return null;
      const section = button.closest('fieldset');
      return section.querySelector('.update-error')?.textContent ||
        section.querySelector('[role=status]')?.textContent;
    `), 'online update check finished')
    assert.equal(result, 'Frost is up to date')
    console.log('Online update check showed the loader and reported the installed version as current.')
  }
  await execute('document.getElementById("setX").click()')
  await waitUntil(() => execute('return !document.querySelector("dialog[open]")'), 'settings closed')

  swarm = await startSwarm()
  metadata = join(resolve(profile), `${swarm.name}.torrent`)
  await writeFile(metadata, swarm.torrent)
  await invoke('add_torrent', { path: metadata })
  torrentAdded = true
  await waitUntil(async () => (await invoke('list_torrents')).some(row =>
    row.id === swarm.id && row.status === 'seeding'), 'local appearance fixture finished downloading')
  await waitUntil(() => execute(`
    const row = document.querySelector('[data-torrent-id="${swarm.id}"]');
    return row?.querySelector('.transfer-status')?.textContent === 'Seeding';
  `), 'M26: transfer state is localized')
  await execute(`document.querySelector('[data-torrent-id="${swarm.id}"] .transfer-select').click()`)
  await waitUntil(() => execute(`return !!document.querySelector('[data-action-torrent-id="${swarm.id}"]')`),
    'appearance fixture selected in the inspector')
  await execute(`document.querySelector('[data-action-torrent-id="${swarm.id}"] button[aria-label="Pause"]').click()`)
  await waitUntil(async () => (await invoke('list_torrents')).some(row => row.id === swarm.id && row.status === 'paused'),
    'appearance fixture paused')
  await waitUntil(() => execute(`
    const row = document.querySelector('[data-torrent-id="${swarm.id}"]');
    return row?.querySelector('.transfer-status')?.textContent === 'Paused' &&
      document.querySelector('[data-action-torrent-id="${swarm.id}"] button[aria-label="Resume"]') !== null;
  `), 'M26: paused state and resume action are localized')
  await execute(`document.querySelector('[data-action-torrent-id="${swarm.id}"] button[aria-label="Resume"]').click()`)
  await waitUntil(async () => (await invoke('list_torrents')).some(row => row.id === swarm.id && row.status === 'seeding'),
    'appearance fixture resumed')

  const previous = await tray()
  assert.equal(previous.running, true, 'Frost profile is running before restart')
  await command('DELETE', sessionPath)
  sessionPath = undefined
  await waitUntil(async () => !(await tray()).running, 'Frost exited after WebDriver closed its session')
  execute = await openSession()
  await waitUntil(() => execute('return document.documentElement.dataset.theme === "light"'),
    'light theme restored after restart')
  const restored = await invoke('get_settings')
  assert.equal(restored.language, 'en', 'M27: language restored after restart')
  assert.equal(restored.theme, 'light', 'M27: theme restored after restart')
  assert.ok(Math.abs(restored.opacity - 0.70) < 0.001, 'M27: opacity restored after restart')
  await waitUntil(() => execute('return document.querySelector("h1")?.textContent === "All torrents"'),
    'M27: language took effect after restart')
  await waitUntil(() => execute(`
    return Math.abs(Number(getComputedStyle(document.documentElement)
      .getPropertyValue('--frost-opacity').trim()) - 0.70) < 0.001;
  `), 'M27: opacity took effect after restart')
  if (process.env.FROST_REAL_TRAY === '1') await useNativeTray('Quit Frost', true)
  console.log('M25–M27: opacity and language saved, restored, and applied after restart.')
  console.log('Manual M25 check: disable Windows Transparency effects and confirm the opaque setting remains readable.')
  console.log('Manual M26 check: inspect the native Windows tray menu in both RU and EN.')
} finally {
  if (invoke && originalSettings) {
    if (torrentAdded && swarm) await invoke('remove_torrent', { id: swarm.id, deleteFiles: true }).catch(() => {})
    await invoke('save_settings', { settings: originalSettings }).catch(() => {})
  }
  if (sessionPath) await command('DELETE', sessionPath).catch(() => {})
  await swarm?.close()
  if (metadata) await unlink(metadata).catch(() => {})
}
