import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, unlink, writeFile, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { startPexSwarm } from './pex-swarm.mjs'
import { webdriverCapabilities } from './webdriver.mjs'

const binary = resolve(process.argv[2] ?? 'src-tauri/target/debug/frost.exe')
const profile = process.argv[3]
const driver = process.env.FROST_WEBDRIVER_URL ?? 'http://127.0.0.1:4444'
if (!profile) throw new Error('Usage: node tests/integration/pex.smoke.mjs <frost.exe> <isolated-profile>')
await mkdir(resolve(profile), { recursive: true })

async function command(method, path, body) {
  const response = await fetch(driver + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(`WebDriver ${method} ${path}: ${data.value?.message ?? response.status}`)
  return data.value
}

async function waitUntil(check, description, timeout = 35_000) {
  const deadline = Date.now() + timeout
  do {
    const value = await check()
    if (value) return value
    await delay(150)
  } while (Date.now() < deadline)
  assert.fail(description)
}

const swarm = await startPexSwarm()
const metadata = join(resolve(profile), `${swarm.name}.torrent`)
let sessionPath
let invoke
try {
  assert.notEqual(swarm.bootstrapPort, swarm.seedPort, 'tracker bootstrap and PEX-discovered seed are separate peers')
  await writeFile(metadata, swarm.torrent)
  const session = await command('POST', '/session', {
    capabilities: { alwaysMatch: webdriverCapabilities(binary) },
  })
  sessionPath = `/session/${session.sessionId}`
  const execute = (script, ...args) => command('POST', sessionPath + '/execute/sync', { script, args })
  await waitUntil(() => execute('return Boolean(window.__TAURI_INTERNALS__)'), 'Tauri IPC became available')
  invoke = (name, args = {}) => execute(
    'return window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1])', name, args,
  )
  await invoke('add_torrent', { path: metadata })
  await waitUntil(async () => (await invoke('list_torrents')).some(row =>
    row.id === swarm.id && row.status === 'seeding'),
  'M09: Frost found the seed through PEX and completed the torrent')
  assert.ok(swarm.counters.announces > 0, 'M09: Frost obtained only the bootstrap peer from the tracker')
  assert.ok(swarm.counters.bootstrapConnections > 0, 'M09: Frost connected to the advertised PEX peer')
  assert.equal(swarm.counters.pexMessages, 1, 'M09: bootstrap peer sent the PEX endpoint')
  assert.ok(swarm.counters.seedConnections > 0, 'M09: Frost connected to the peer learned through PEX')
  assert.ok(swarm.counters.pieceRequests > 0, 'M09: Frost requested payload from the PEX-discovered seed')
  for (const file of swarm.files) {
    const downloaded = await readFile(join((await invoke('get_torrent_details', { id: swarm.id })).downloadDir, file.name))
    assert.equal(createHash('sha256').update(downloaded).digest('hex'),
      createHash('sha256').update(file.bytes).digest('hex'), file.name)
  }
  console.log('M09: PEX supplied the unadvertised seed and downloaded files match SHA-256.')
} finally {
  if (invoke) await invoke('remove_torrent', { id: swarm.id, deleteFiles: true }).catch(() => {})
  if (sessionPath) await command('DELETE', sessionPath).catch(() => {})
  await swarm.close()
  await unlink(metadata).catch(() => {})
}
