import assert from 'node:assert/strict'
import { createSocket } from 'node:dgram'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import { access, cp, mkdir, open, readFile, rename, statfs, unlink, writeFile } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { encode, startLeecher, startSwarm } from './swarm.mjs'
import { nativeProfilePid, useNativeTray } from './windows-tray.mjs'
import { webdriverCapabilities, webdriverRequest } from './webdriver.mjs'
import { startMseSwarm } from './mse-swarm.mjs'

const binary = resolve(process.argv[2] ?? 'src-tauri/target/debug/frost.exe')
const profile = process.argv[3]
const driver = process.env.FROST_WEBDRIVER_URL ?? 'http://127.0.0.1:4444'
const realTray = process.env.FROST_REAL_TRAY === '1'
const trayLabels = { open: 'Открыть Frost', pause: 'Приостановить все', resume: 'Возобновить все', quit: 'Выйти из приложения' }
let nativeProcess
async function tray(menuItem) {
  if (menuItem !== undefined) {
    if (realTray) {
      await useNativeTray(trayLabels[menuItem])
      return
    }
    if (menuItem === 'quit') {
      // Let WebDriver return before the tray action tears down its WebView.
      await execute(`
        setTimeout(() => {
          void window.__TAURI_INTERNALS__.invoke("qa_tray_action", { action: "quit" });
        }, 100);
        return true;
      `)
      return
    }
    await execute('return window.__TAURI_INTERNALS__.invoke("qa_tray_action", { action: arguments[0] })', menuItem)
    return
  }
  const pid = await getProcessId()
  const visible = await execute('return window.__TAURI_INTERNALS__.invoke("plugin:window|is_visible", { label: "main" })')
  return { pid, running: processIsRunning(pid), visible }
}

async function getProcessId() {
  if (realTray) {
    if (nativeProcess?.session !== path) {
      nativeProcess = { session: path, pid: await nativeProfilePid(binary, resolve(profile)) }
    }
    return nativeProcess.pid
  }
  return execute('return window.__TAURI_INTERNALS__.invoke("qa_process_id")')
}

function command(method, path, body) {
  return webdriverRequest(driver, method, path, body)
}

async function openSession(application = binary) {
  const session = await command('POST', '/session', {
    capabilities: { alwaysMatch: webdriverCapabilities(application) },
  })
  const nextPath = `/session/${session.sessionId}`
  await waitUntil(async () => {
    const response = await command('POST', nextPath + '/execute/sync', {
      script: 'return Boolean(window.__TAURI_INTERNALS__)', args: [],
    })
    return response === true
  }, 'Tauri API became available after opening the window')
  return nextPath
}

let dht
if (profile && process.env.FROST_DHT_ONLY === '1') {
  dht = await startDhtFixture()
}
let path

function execute(script, ...args) {
  return command('POST', path + '/execute/sync', { script, args })
}

function processIsRunning(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    if (error.code === 'ESRCH') return false
    throw error
  }
}

async function startDhtFixture() {
  const swarm = await startSwarm({ publicTorrent: true })
  const socket = createSocket('udp4')
  socket.bind(Number(process.env.FROST_TEST_DHT_PORT ?? 0), '127.0.0.1')
  await once(socket, 'listening')
  const nodeId = Buffer.alloc(20, 0x42)
  const compactNode = Buffer.concat([nodeId, Buffer.from([127, 0, 0, 1, 0, 0])])
  compactNode.writeUInt16BE(socket.address().port, 24)
  const hash = Buffer.from(swarm.id, 'hex')
  const peer = Buffer.from([127, 0, 0, 1, 0, 0])
  peer.writeUInt16BE(swarm.seedPort, 4)
  const queries = { received: 0, findNode: 0, getPeers: 0, matched: 0, peerReplies: 0, replyErrors: 0 }
  socket.on('message', (request, sender) => {
    queries.received++
    const match = /1:t(\d+):/.exec(request.toString('latin1'))
    if (!match) return
    const offset = match.index + match[0].length
    const transaction = request.subarray(offset, offset + Number(match[1]))
    const result = { id: nodeId }
    if (request.includes(Buffer.from('9:get_peers'))) {
      queries.getPeers++
      result.token = 'qa'
      if (request.includes(hash) && queries.matched === 0) {
        result.values = [peer]
        queries.matched++
      } else {
        result.nodes = Buffer.alloc(0)
      }
    } else if (request.includes(Buffer.from('9:find_node'))) {
      queries.findNode++
      result.nodes = compactNode
    }
    socket.send(encode({ t: transaction, y: 'r', r: result }), sender.port, sender.address, error => {
      if (error) queries.replyErrors++
      else if (result.values) queries.peerReplies++
    })
  })
  const state = join(resolve(profile), 'state')
  await mkdir(state, { recursive: true })
  await writeFile(join(state, 'qa-dht-port'), String(socket.address().port))
  const id = '11'.repeat(20)
  await writeFile(join(state, 'dht.json'), JSON.stringify({
    addr: '127.0.0.1:0',
    table: { id, size: 1, buckets: { size: 1, max_size: 512, data: [{
      bits: 160, start: '00'.repeat(20), end_inclusive: 'ff'.repeat(20),
      data: { Leaf: { nodes: [{ id: nodeId.toString('hex'), addr: `127.0.0.1:${socket.address().port}` }] } },
    }] } },
    peer_store: null,
  }))
  return { swarm, queries, async close() {
    await Promise.all([new Promise(resolve => socket.close(resolve)), swarm.close()])
  } }
}

async function clickButton(label) {
  // The row can show the final status before the pending action releases its buttons.
  const button = await waitUntil(() => execute(
    'return document.querySelector(arguments[0])',
    `button[aria-label="${label}"]:enabled`,
  ), `button enabled: ${label}`)
  await command('POST', path + '/element/' + button['element-6066-11e4-a52e-4f735466cecf'] + '/click', {})
}

async function selectTorrent(id) {
  await execute(`document.querySelector('[data-torrent-id="' + arguments[0] + '"] .transfer-select').click();`, id)
  await waitUntil(() => execute(`
    return !!document.querySelector('[data-action-torrent-id="' + arguments[0] + '"]');
  `, id), 'inspector shows actions for the selected torrent')
}

async function waitUntil(check, description, timeout = 25000) {
  const deadline = Date.now() + timeout
  do {
    const value = await check()
    if (value) return value
    await delay(150)
  } while (Date.now() < deadline)
  assert.fail(description)
}

async function isMaximized() {
  return execute('return window.__TAURI_INTERNALS__.invoke("plugin:window|is_maximized", { label: "main" })')
}

async function waitForMaximized(expected) {
  const deadline = Date.now() + 5000
  do {
    if (await isMaximized() === expected) return
    await delay(100)
  } while (Date.now() < deadline)
  assert.equal(await isMaximized(), expected)
}

async function verifyMse() {
  const swarm = await startMseSwarm(process.env.FROST_QA_ARIA2, resolve(profile))
  try {
    await waitUntil(swarm.ready, 'aria2 started seeding with MSE required')
    await execute('return window.__TAURI_INTERNALS__.invoke("add_torrent", { path: arguments[0] })', swarm.source)
    await waitUntil(() => execute(`
      return window.__TAURI_INTERNALS__.invoke("list_torrents").then(rows =>
        rows.some(row => row.id === arguments[0] && row.status === 'seeding'));
    `, swarm.id), 'MSE-only download completed')
    assert.ok(swarm.announces() > 0)
    assert.deepEqual(await readFile(join(await torrentOutput(swarm.id), swarm.name)), swarm.payload)
    console.log('MSE-only seed supplied the complete payload and verified bytes match.')
  } finally {
    await swarm.close()
  }
}

async function torrentOutput(id) {
  const details = await execute(
    'return window.__TAURI_INTERNALS__.invoke("get_torrent_details", { id: arguments[0] })', id,
  )
  return details.downloadDir
}

async function exitForRestart() {
  const pid = await getProcessId()
  assert.ok(processIsRunning(pid), 'the original Frost process is running')
  await tray('quit')
  try {
    await waitUntil(() => !processIsRunning(pid), `tray exit stopped Frost PID ${pid} before restarting`)
  } catch (error) {
    const trace = await readFile(join(resolve(profile), 'shutdown.trace'), 'utf8')
      .catch(() => 'No shutdown events recorded')
    throw new Error(`${error.message}\nFrost shutdown trace:\n${trace}`, { cause: error })
  }
  console.log(`Tray exit stopped Frost PID ${pid}; reopening the same profile.`)
  await command('DELETE', path).catch(error => {
    if (error.webdriverCode !== 'invalid session id') throw error
  })
  path = null
  return pid
}

async function checkSavedProfile(paused, active, expectedOrder) {
  const invoke = (name, args) => execute('return window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1])', name, args ?? {})
  const rows = await waitUntil(async () => {
    const list = await invoke('list_torrents')
    return list.some(row => row.id === paused && row.status === 'paused') &&
      list.some(row => row.id === active && row.status === 'downloading') && list
  }, 'restored manual pause and active download')
  assert.deepEqual(rows.map(row => row.id), expectedOrder)
  assert.deepEqual(rows.map(row => row.queuePosition), [0, 1])
  const details = await invoke('get_torrent_details', { id: paused })
  assert.deepEqual(details.files.map(file => file.selected), [true, true, false])
  assert.equal((await invoke('get_settings')).theme, 'light')
}

async function verifyDownload() {
  const swarm = await startSwarm({ holdSecondPiece: true, pieceCount: 3 })
  const active = await startSwarm({ holdSecondPiece: true })
  const metadata = join(resolve(profile), swarm.name + '.torrent')
  const invalid = join(resolve(profile), 'invalid.torrent')
  const unsafe = join(resolve(profile), 'unsafe.torrent')
  const destination = join(resolve(profile), 'selected downloads')
  const existing = join(destination, `${swarm.name}-${swarm.id}`)
  const selectedFiles = [0, 1]
  const selectedBytes = selectedFiles.reduce((sum, index) => sum + swarm.files[index].bytes.length, 0)
  try {
    await writeFile(invalid, 'invalid metadata')
    const add = `return window.__TAURI_INTERNALS__.invoke("add_torrent", {
      path: arguments[0], ...arguments[1],
    }).catch(error => ({error}))`
    const rejected = await execute(add, invalid)
    assert.match(rejected.error, /Не удалось прочитать/)
    const unsafeTorrent = Buffer.from(swarm.torrent)
    const originalName = unsafeTorrent.indexOf('first.bin')
    assert.notEqual(originalName, -1)
    unsafeTorrent.write('a:bad.bin', originalName)
    await writeFile(unsafe, unsafeTorrent)
    assert.match((await execute(add, unsafe)).error, /недопустимый путь/)
    await mkdir(existing, { recursive: true })
    const sentinel = join(existing, swarm.files[0].name)
    await writeFile(sentinel, 'existing file')
    await writeFile(metadata, swarm.torrent)
    const torrent = await execute(add, metadata, { downloadDir: destination, selectedFiles })
    assert.equal(torrent.id, swarm.id, JSON.stringify(torrent))
    const duplicate = await execute(add, metadata)
    assert.match(duplicate.error, /уже есть/)

    const progress = () => execute('return document.querySelector(".transfer progress")?.value')
    const status = () => execute('return document.querySelector(".transfer-status")?.textContent')
    const partial = await waitUntil(async () => {
      const percent = await progress()
      return percent > 0 && percent < 100 && percent
    }, 'partial progress was visible in the library')
    await waitUntil(() => swarm.counters.pieceRequests[1] > 0, 'the first torrent requested its missing piece')
    await clickButton('Приостановить')
    await waitUntil(async () => await status() === 'Пауза', 'paused status became visible')
    const pausedRates = await execute(`
      const id = arguments[0]
      return window.__TAURI_INTERNALS__.invoke("list_torrents").then(rows => {
        const row = rows.find(item => item.id === id)
        return [row.downloadBps, row.uploadBps, row.etaSeconds]
      })
    `, swarm.id)
    assert.deepEqual(pausedRates, [0, 0, null], 'pause clears rates and ETA without waiting for the speed window')
    const pauseAgain = 'return window.__TAURI_INTERNALS__.invoke("pause_torrent", { id: arguments[0] }).then(() => true)'
    assert.equal(await execute(pauseAgain, swarm.id), true)
    const pauseBatch = 'return window.__TAURI_INTERNALS__.invoke("set_torrents_paused", { ids: [arguments[0]], pause: true }).then(() => true)'
    assert.equal(await execute(pauseBatch, swarm.id), true)
    const blocksAtPause = swarm.counters.blocks
    await waitUntil(() => swarm.connectedPeers() === 0, 'pause disconnected the seed')
    swarm.releaseSecondPiece()
    await delay(1000)
    assert.equal(await status(), 'Пауза')
    assert.equal(await progress(), partial)
    assert.equal(swarm.counters.blocks, blocksAtPause)
    const activeMetadata = join(resolve(profile), active.name + '.torrent')
    await writeFile(activeMetadata, active.torrent)
    assert.equal((await execute(add, activeMetadata)).id, active.id)
    const list = () => execute('return window.__TAURI_INTERNALS__.invoke("list_torrents")')
    await waitUntil(async () => (await list()).some(row =>
      row.id === active.id && row.status === 'downloading' && row.downloadedBytes > 0 && row.downloadedBytes < row.totalBytes),
    'second torrent was actively downloading when Frost quit')
    await waitUntil(() => active.counters.pieceRequests[1] > 0, 'the active torrent requested its missing piece')
    const candidate = process.env.FROST_QA_CANDIDATE
    if (candidate) {
      assert.equal(resolve(profile), resolve(process.env.FROST_PROFILE_DIR))
      assert.equal(await nativeProfilePid(binary, resolve(profile)), await getProcessId())
      await execute('return window.__TAURI_INTERNALS__.invoke("set_theme", { theme: "light" })')
    }
    const pid = await exitForRestart()
    await unlink(metadata)
    await unlink(activeMetadata)
    if (process.env.FROST_QA_UPGRADE_INSTALLER) {
      const { stdout } = await promisify(execFile)(process.env.FROST_QA_UPGRADE_PWSH, [
        '-NoProfile', '-NonInteractive', '-Command', `
          $ErrorActionPreference = 'Stop'
          $installer = $env:FROST_QA_UPGRADE_INSTALLER
          $result = Start-Process -FilePath $installer -ArgumentList '/S' -PassThru -Wait
          if ($result.ExitCode -ne 0) { throw "Upgrade installer exited with $($result.ExitCode)." }
          $installed = Join-Path (Get-Item 'HKCU:\\Software\\Frost\\Frost').GetValue('') 'frost.exe'
          if ($installed -ne $env:FROST_QA_UPGRADE_BINARY) { throw 'The installed path changed.' }
          $actual = (Get-Item -LiteralPath $installed).VersionInfo.ProductVersion
          $expected = (Get-Item -LiteralPath $installer).VersionInfo.ProductVersion
          if ($actual -ne $expected -or [version]$actual -le [version]'1.0.0') {
            throw "Unexpected installed version $actual. Expected $expected."
          }
          Write-Output "Installed Frost $actual over 1.0.0 at the existing path."
        `,
      ], { env: { ...process.env, FROST_QA_UPGRADE_BINARY: binary }, timeout: 120000, windowsHide: true })
      console.log(stdout.trim())
    }
    if (candidate) {
      // Keep the original fixture intact. Reopen a copy at the same path for absolute session paths.
      const original = join(profile, 'before-upgrade')
      const state = join(profile, 'state')
      await rename(state, original)
      await cp(original, state, { recursive: true, force: false, errorOnExist: true })
      path = await openSession(candidate)
      assert.equal(await nativeProfilePid(candidate, resolve(profile)), await getProcessId())
      await checkSavedProfile(swarm.id, active.id, [swarm.id, active.id])
      await waitUntil(() => active.counters.pieceRequests[1] >= 2, 'candidate resumed the active transfer')
      await execute('return window.__TAURI_INTERNALS__.invoke("move_torrent", { id: arguments[0], position: 0 })', active.id)
      await exitForRestart()
    }
    path = await openSession()
    assert.notEqual(await getProcessId(), pid, 'restart opened the profile in a new process')
    if (candidate) {
      assert.equal(await nativeProfilePid(binary, resolve(profile)), await getProcessId())
      await checkSavedProfile(swarm.id, active.id, [active.id, swarm.id])
      console.log('Baseline to candidate and back: queue change, theme, selection and pause verified.')
    }
    await waitUntil(() => active.counters.pieceRequests[1] >= (candidate ? 3 : 2),
      'restored active torrent reconnected and requested its missing piece')
    active.releaseSecondPiece()
    await waitUntil(async () => {
      const rows = await list()
      return rows.some(row => row.id === swarm.id && row.status === 'paused' && row.totalBytes === selectedBytes) &&
        rows.some(row => row.id === active.id && row.status === 'seeding')
    }, 'restart kept the paused entry and automatically completed the previously active download')
    assert.equal(active.counters.blocks, 2, 'active transfer kept its valid piece across tray exit')
    for (const file of active.files) {
      assert.deepEqual(await readFile(join(await torrentOutput(active.id), file.name)), file.bytes)
    }
    await execute('return window.__TAURI_INTERNALS__.invoke("remove_torrent", {id: arguments[0], deleteFiles: false})', active.id)
    await waitUntil(() => execute('return document.querySelectorAll(".transfer").length === 1'), 'restored active torrent was removed')
    await waitUntil(async () => await status() === 'Пауза', 'torrent was restored paused in a new process')
    assert.equal(await execute('return document.querySelector(".transfer")?.getAttribute("data-torrent-id")'), swarm.id)
    assert.equal(await progress(), partial)
    assert.equal(swarm.counters.blocks, blocksAtPause)
    await clickButton('Возобновить')
    await waitUntil(async () => await progress() === 100, 'resumed transfer reached 100%')
    assert.ok(swarm.counters.announces > 0)
    assert.equal(swarm.counters.blocks, selectedFiles.length)
    assert.equal(swarm.counters.blocks - blocksAtPause, 1, 'only the missing piece was downloaded after restart')

    assert.equal(await status(), 'Раздаётся')
    await clickButton('Приостановить')
    await waitUntil(async () => await status() === 'Пауза', 'completed transfer was paused')
    assert.equal(await progress(), 100)
    // The previously selected row may have been the one removed after restart.
    await selectTorrent(swarm.id)
    await clickButton('Удалить торрент и файлы')
    await clickButton('Убрать из списка, сохранив файлы')
    await waitUntil(async () =>
      await execute('return document.querySelector(".empty h2")?.textContent') === 'Библиотека пуста',
    'removed transfer disappeared from the library')

    const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
    for (const index of selectedFiles) {
      const file = swarm.files[index]
      const downloaded = await readFile(join(existing + '-1', file.name))
      assert.equal(sha256(downloaded), sha256(file.bytes), file.name)
    }
    assert.equal(swarm.counters.pieceRequests[2], 0, 'restart did not change the saved file selection')
    assert.equal(await readFile(sentinel, 'utf8'), 'existing file')
    console.log(`Local torrent resumed at ${partial}% after restart. The missing piece was downloaded and both files match SHA-256.`)
  } finally {
    await swarm.close()
    await active.close()
  }
}

async function verifyBackground() {
  const swarm = await startSwarm({ holdSecondPiece: true })
  try {
    const metadata = join(resolve(profile), swarm.name + '.torrent')
    await writeFile(metadata, swarm.torrent)
    const initial = await tray()
    assert.equal(initial.visible, true)
    await execute('return window.__TAURI_INTERNALS__.invoke("add_torrent", { path: arguments[0] })', metadata)
    await waitUntil(() => swarm.counters.blocks === 1, 'first piece transferred')
    await waitUntil(() => swarm.counters.pieceRequests[1] > 0, 'second piece request was held before pausing')
    await clickButton('Закрыть')
    let closeState = initial
    const hidden = await waitUntil(async () => {
      closeState = await tray()
      assert.equal(closeState.running, true, `closing the window exited Frost: ${JSON.stringify(closeState)}`)
      return !closeState.visible && closeState
    }, 'native window became hidden', 7000).catch(error => {
      throw new Error(`${error.message}; last tray state: ${JSON.stringify(closeState)}`, { cause: error })
    })
    assert.deepEqual(hidden, { ...initial, visible: false }, 'close hid main while keeping the same Frost process')
    await tray('pause')
    const torrents = () => execute('return window.__TAURI_INTERNALS__.invoke("list_torrents")')
    const expectedTorrentCount = process.env.FROST_I08_ONLY === '1' ? 1 : 3
    await waitUntil(async () => {
      const rows = await torrents()
      return rows.length >= expectedTorrentCount && rows.every(row => row.status === 'paused')
    }, 'tray pause stopped every torrent')
    assert.equal(swarm.counters.blocks, 1)
    await tray('resume')
    await swarm.releaseSecondPiece()
    try {
      await waitUntil(() => swarm.counters.blocks === 2, 'second piece transferred while hidden')
    } catch (error) {
      throw new Error(`${error.message}; swarm=${JSON.stringify(swarm.counters)}; torrents=${JSON.stringify(await torrents())}`, { cause: error })
    }
    await waitUntil(async () => {
      const rows = await torrents()
      return rows.length >= expectedTorrentCount && rows.every(row => row.status === 'seeding')
    }, 'every torrent finished or resumed seeding while hidden')
    assert.equal((await tray()).visible, false)
    const output = await torrentOutput(swarm.id)
    for (const file of swarm.files) assert.deepEqual(await readFile(join(output, file.name)), file.bytes)
    await tray('open')
    await waitUntil(async () => (await tray()).visible, 'tray restored the window')
    assert.deepEqual(await tray(), initial, 'restored the original native window and process')
    const rows = await torrents()
    assert.ok(rows.length >= expectedTorrentCount && rows.every(row => row.status === 'seeding'), 'tray resume restarted the whole library')
    console.log('QA tray actions paused and resumed the library; a hidden transfer completed and the original window reopened.')
  } finally {
    await swarm.close()
  }
}

async function verifyRecheckAndRemoval() {
  const swarm = await startSwarm()
  const metadata = join(resolve(profile), swarm.name + '.torrent')
  let output
  const sentinel = () => join(output, 'user-note.txt')
  const dialog = 'dialog[open][aria-label="Удалить скачанные файлы?"]'
  const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
  const diskHash = async file => sha256(await readFile(join(output, file.name)))
  const status = () => execute('return document.querySelector(".transfer-status")?.textContent')
  try {
    await writeFile(metadata, swarm.torrent)
    const torrent = await execute('return window.__TAURI_INTERNALS__.invoke("add_torrent", { path: arguments[0] })', metadata)
    assert.equal(torrent.id, swarm.id)
    output = await torrentOutput(swarm.id)
    await waitUntil(async () => await status() === 'Раздаётся', 'both files reached completion before recheck')
    await selectTorrent(swarm.id)
    for (const file of swarm.files) assert.equal(await diskHash(file), sha256(file.bytes))
    await writeFile(sentinel(), 'unrelated user data')
    const damaged = swarm.files[1]
    const handle = await open(join(output, damaged.name), 'r+')
    try {
      await handle.write(Buffer.from([damaged.bytes[0] ^ 0xff]), 0, 1, 0)
    } finally {
      await handle.close()
    }
    assert.notEqual(await diskHash(damaged), sha256(damaged.bytes))
    const before = swarm.counters.blocks
    await clickButton('Перепроверить файлы')
    await waitUntil(async () =>
      swarm.counters.blocks > before && await status() === 'Раздаётся' && await diskHash(damaged) === sha256(damaged.bytes),
    'recheck fetched the damaged piece and restored SHA-256')
    assert.equal(swarm.counters.blocks - before, 1, 'recheck kept the intact piece')

    await clickButton('Удалить торрент и файлы')
    await waitUntil(() => execute('return !!document.querySelector(arguments[0])', dialog), 'delete confirmation opened')
    await clickButton('Отмена')
    await waitUntil(() => execute('return !document.querySelector(arguments[0])', dialog), 'cancel closed confirmation')
    assert.equal(await status(), 'Раздаётся')
    for (const file of swarm.files) assert.equal(await diskHash(file), sha256(file.bytes))
    assert.equal(await readFile(sentinel(), 'utf8'), 'unrelated user data')

    await clickButton('Удалить торрент и файлы')
    await clickButton('Удалить с диска')
    await waitUntil(() => execute('return document.querySelectorAll(".transfer").length === 0'), 'confirmed removal cleared the library')
    for (const file of swarm.files) await assert.rejects(readFile(join(output, file.name)), { code: 'ENOENT' })
    assert.equal(await readFile(sentinel(), 'utf8'), 'unrelated user data')
    console.log('Recheck fetched one damaged piece and restored SHA-256. Cancel preserved both files; confirmation removed both and kept the unrelated file.')
  } finally {
    await swarm.close()
  }
}

async function verifySelection() {
  const swarm = await startSwarm()
  const folder = join(resolve(profile), 'selected-destination')
  const metadata = join(resolve(profile), swarm.name + '.torrent')
  try {
    await mkdir(folder)
    await writeFile(metadata, swarm.torrent)
    const invoke = (name, args) => execute(
      'return window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1]).catch(error => ({error}))',
      name, args,
    )
    const preview = await invoke('inspect_torrent', { source: metadata })
    assert.equal(preview.id, swarm.id)
    assert.deepEqual(preview.files, swarm.files.map((file, index) => ({
      index, path: file.name, sizeBytes: file.bytes.length, downloadedBytes: 0, selected: true,
    })))
    const args = { path: metadata, downloadDir: folder, expectedId: preview.id, selectedFiles: [1] }
    assert.match((await invoke('add_torrent', { ...args, selectedFiles: [] })).error, /хотя бы один/)
    assert.match((await invoke('add_torrent', { ...args, selectedFiles: [2] })).error, /нет в торренте/)
    assert.match((await invoke('add_torrent', { ...args, expectedId: '0'.repeat(40) })).error, /изменился/)
    assert.match((await invoke('add_torrent', { ...args, downloadDir: folder + '/..' })).error, /папку загрузки/)
    assert.equal((await invoke('add_torrent', args)).id, swarm.id)
    await waitUntil(async () =>
      await execute('return document.querySelector(".transfer-status")?.textContent') === 'Раздаётся',
    'selected files reached completion')
    await selectTorrent(swarm.id)
    const output = await torrentOutput(swarm.id)
    const downloaded = await readFile(join(output, 'second.bin'))
    const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
    assert.equal(sha256(downloaded), sha256(swarm.files[1].bytes))
    await assert.rejects(readFile(join(output, 'first.bin')), { code: 'ENOENT' })
    assert.equal(swarm.counters.blocks, 1)
    const status = () => execute('return document.querySelector(".transfer-status")?.textContent')
    await clickButton('Приостановить')
    await waitUntil(async () => await status() === 'Пауза', 'selective transfer paused')
    const damaged = Buffer.from(downloaded)
    damaged[0] ^= 0xff
    await writeFile(join(output, 'second.bin'), damaged)
    assert.equal(await invoke('recheck_torrent', { id: swarm.id }), null)
    await waitUntil(() => execute(`const row = document.querySelector(".transfer")
      return row?.querySelector(".transfer-status").textContent === "Пауза" &&
        row.querySelector("progress").value === 0`), 'recheck detected damage and preserved pause')
    assert.equal(swarm.counters.blocks, 1, 'paused recheck did not fetch a block')
    assert.deepEqual(await readFile(join(output, 'second.bin')), damaged)
    await clickButton('Возобновить')
    await waitUntil(async () => await status() === 'Раздаётся', 'selected file recovered after resume')
    assert.equal(sha256(await readFile(join(output, 'second.bin'))), sha256(swarm.files[1].bytes))
    await assert.rejects(readFile(join(output, 'first.bin')), { code: 'ENOENT' })
    assert.equal(swarm.counters.blocks, 2, 'resume fetched only the selected piece')
    console.log('Paused recheck retained the selection and destination; resume repaired only second.bin.')

    const id = swarm.id
    const details = () => invoke('get_torrent_details', { id })
    assert.deepEqual((await details()).files.map(file => file.selected), [false, true])
    await clickButton('Приостановить')
    await waitUntil(async () => await status() === 'Пауза', 'snapshot shows the paused transfer')
    assert.match((await invoke('set_file_priority', { id, selectedFiles: [2] })).error, /нет в торренте/)
    await waitUntil(() => execute('return document.querySelectorAll("#ifiles input[type=checkbox]").length === 2'),
      'inspector file checkboxes became available')
    await waitUntil(() => execute('return document.querySelectorAll("#ifiles .fl .trk .bar").length === 2 && document.querySelectorAll("#ifiles .fl .fl-act").length === 2'),
      'inspector file progress bars and pause buttons are rendered')
    await execute('document.querySelectorAll("#ifiles .fl .fl-act")[1].click()')
    await waitUntil(async () => (await details()).files.map(file => file.selected).join() === 'false,false' &&
      await status() === 'Пауза', 'pausing the last selected file leaves the transfer paused')
    await waitUntil(() => execute('return document.querySelectorAll("#ifiles .fl .fl-act")[1].matches(":enabled")'),
      'last file can be resumed after its selection was saved')
    await execute('document.querySelectorAll("#ifiles .fl .fl-act")[1].click()')
    await waitUntil(async () => (await details()).files.map(file => file.selected).join() === 'false,true',
      'resuming the last file restores the selection')
    await waitUntil(() => execute('return document.querySelectorAll("#ifiles .fl .fl-act")[0].matches(":enabled")'),
      'first file can be selected after the last file was resumed')
    await execute('document.querySelectorAll("#ifiles .fl .fl-act")[0].click()')
    await waitUntil(async () => (await details()).files.map(file => file.selected).join() === 'true,true',
      'resuming first file via per-file button persisted in inspector')
    await execute('document.querySelectorAll("#ifiles input[type=checkbox]")[1].click()')
    await waitUntil(async () => (await details()).files.map(file => file.selected).join() === 'true,false',
      'saved file selection is reflected in details')
    assert.equal(swarm.counters.blocks, 2, 'changing the selection preserved pause')
    await clickButton('Возобновить')
    await waitUntil(async () => await status() === 'Раздаётся', 'snapshot shows the updated selection completed')
    assert.equal(sha256(await readFile(join(output, 'first.bin'))), sha256(swarm.files[0].bytes))
    assert.equal(sha256(await readFile(join(output, 'second.bin'))), sha256(swarm.files[1].bytes))
    assert.equal(swarm.counters.blocks, 3, 'only the newly selected piece was fetched')
    assert.match((await invoke('open_download_folder', { id: '0'.repeat(40) })).error, /не найден/)
    if (process.env.FROST_QA_OPEN_FOLDER === '1') {
      assert.equal(await invoke('open_download_folder', { id }), null)
      console.log('Windows accepted opening the test torrent download folder.')
    }
  } finally {
    await swarm.close()
  }
}

async function verifyMagnetAndDrop() {
  const swarm = await startSwarm()
  const metadata = join(resolve(profile), swarm.name + '.torrent')
  try {
    await writeFile(metadata, swarm.torrent)
    const drop = 'tauri://drag-drop'
    const listeners = `(() => {
      const entries = window.__internal_unstable_listeners_object_id__?.[arguments[0]] ?? {}
      return Object.getOwnPropertyNames(entries).map(key => entries[key])
    })()`
    await waitUntil(() => execute(`return ${listeners}.length`, drop), 'Frost registered the Tauri drop listener')
    await execute(`
      for (const listener of ${listeners}) {
        window.__TAURI_INTERNALS__.runCallback(listener.handlerId, {
          event: arguments[0], payload: { position: { x: 100, y: 100 }, paths: [arguments[1]] }
        })
      }
    `, drop, metadata)
    const title = () => execute('return document.querySelector("dialog[open] .torrent-preview-name")?.textContent')
    await waitUntil(async () => await title() === swarm.name, 'dropped torrent opened its preview')
    await execute('document.querySelector("dialog[open] .dialog-actions .secondary").click()')
    await unlink(metadata)

    await clickButton('Добавить magnet')
    const input = await command('POST', path + '/element', { using: 'css selector', value: '#magnet-source' })
    const inputPath = path + '/element/' + input['element-6066-11e4-a52e-4f735466cecf'] + '/value'
    await command('POST', inputPath, { text: swarm.magnet })
    await clickButton('Открыть magnet')
    const consentOpen = () => execute('return !!document.querySelector("dialog[open][aria-labelledby=magnet-consent-title]")')
    await waitUntil(consentOpen, 'magnet asks for consent before opening its preview')
    assert.equal(swarm.counters.announces, 0)
    assert.equal(swarm.counters.metadata, 0)
    await execute('document.querySelector("dialog[open] .dialog-actions .secondary").click()')
    await waitUntil(async () => !await consentOpen(), 'magnet consent was dismissed')
    assert.equal(swarm.counters.announces, 0)
    assert.equal(swarm.counters.metadata, 0)

    await clickButton('Открыть magnet')
    await waitUntil(consentOpen, 'magnet asks again after cancellation')
    const confirm = await command('POST', path + '/element', {
      using: 'xpath',
      value: '//dialog[@open and @aria-labelledby="magnet-consent-title"]//button[normalize-space(.)="Получить метаданные"]',
    })
    await command('POST', path + '/element/' + confirm['element-6066-11e4-a52e-4f735466cecf'] + '/click', {})
    await waitUntil(async () => await title() === swarm.name, 'confirmed magnet opened its preview')
    assert.equal(swarm.counters.metadata, 1)
    const rows = () => execute('return document.querySelectorAll(".transfer").length')
    assert.equal(await rows(), 1, 'preview did not start another transfer')
    await execute('document.querySelector("dialog[open] input[type=checkbox]").click()')
    await clickButton('Скачать')
    await waitUntil(() => execute('return Array.from(document.querySelectorAll(".transfer")).find(row => row.dataset.torrentId === arguments[0])?.querySelector("progress").value === 100', swarm.id), 'magnet download completed')
    assert.equal(swarm.counters.metadata, 1, 'adding reused the metadata from the preview')
    assert.equal(swarm.counters.blocks, 1)
    assert.deepEqual(await readFile(join(await torrentOutput(swarm.id), 'second.bin')), swarm.files[1].bytes)
    console.log('The Tauri drop event opened selection. Magnet metadata came from the seed and only the selected file was transferred.')
  } finally {
    await swarm.close()
  }
}

async function verifySingleTracker(protocol) {
  let tls
  if (protocol === 'HTTPS') {
    tls = process.env.FROST_QA_TLS_PFX
      ? { pfx: await readFile(process.env.FROST_QA_TLS_PFX), passphrase: process.env.FROST_QA_TLS_PASSWORD }
      : { cert: await readFile(process.env.FROST_QA_TLS_CERT), key: await readFile(process.env.FROST_QA_TLS_KEY) }
  }
  const swarm = await startSwarm({ udp: protocol === 'UDP', tls })
  const metadata = join(resolve(profile), swarm.name + '.torrent')
  const invoke = (name, args = {}) =>
    execute('return window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1])', name, args)
  try {
    await writeFile(metadata, swarm.torrent)
    console.log('M09: submitting torrent to the ' + protocol + ' tracker scenario.')
    await invoke('add_torrent', { path: metadata })
    console.log('M09: torrent accepted; waiting for the ' + protocol + ' peer and completed download.')
    await waitUntil(async () => (await invoke('list_torrents')).some(row =>
      row.id === swarm.id && row.status === 'seeding'), `M09: download via local ${protocol} tracker completed`)
    assert.ok(swarm.counters.announces > 0, `M09: Frost announced via ${protocol}`)
    console.log('M09: payload received; verifying files from the ' + protocol + ' tracker.')
    for (const file of swarm.files) {
      assert.deepEqual(await readFile(join(await torrentOutput(swarm.id), file.name)), file.bytes)
    }
    console.log(`M09: ${protocol} tracker supplied the peer and downloaded contents match.`)
  } finally {
    await swarm.close()
  }
}

async function verifySelectionWithFullQueue() {
  const invoke = (name, args) => execute(
    'return window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1])',
    name, args,
  )
  const original = await invoke('get_settings')
  const held = await startSwarm({ holdSecondPiece: true })
  const selective = await startSwarm()
  const add = async (swarm, selectedFiles) => {
    const path = join(resolve(profile), swarm.name + '.torrent')
    await writeFile(path, swarm.torrent)
    return invoke('add_torrent', { path, selectedFiles })
  }
  const row = async id => (await invoke('list_torrents')).find(item => item.id === id)
  try {
    await invoke('save_settings', { settings: { ...original, maxActiveDownloads: 2 } })
    await add(held, [0, 1])
    await add(selective, [1])
    await waitUntil(async () => {
      const active = await row(held.id)
      return active?.status === 'downloading' && active.downloadedBytes > 0 &&
        (await row(selective.id))?.status === 'seeding'
    }, 'the earlier transfer holds a slot and the selective torrent is seeding')
    await invoke('save_settings', { settings: { ...original, maxActiveDownloads: 1 } })
    await invoke('set_file_priority', { id: selective.id, selectedFiles: [0] })
    assert.equal((await row(selective.id)).status, 'queued')
    assert.equal((await invoke('get_session_stats')).activeDownloads, 1)
    assert.equal(selective.counters.pieceRequests[0], 0)
    held.releaseSecondPiece()
    await waitUntil(async () => (await row(selective.id))?.status === 'seeding',
      'the newly selected file completed once the slot became free')
    assert.equal(selective.counters.pieceRequests[0], 1)
    console.log('Changing selection on a seeding torrent respected the already occupied download slot.')
  } finally {
    await held.close()
    await selective.close()
    for (const swarm of [held, selective]) {
      await invoke('remove_torrent', { id: swarm.id, deleteFiles: false })
    }
    await invoke('save_settings', { settings: original })
  }
}

async function verifyTorrentActions() {
  await verifyRecheckAndRemoval()
  await verifySelection()
  await verifyMagnetAndDrop()
  await verifySelectionWithFullQueue()
}

async function measureActiveLibrary() {
  assert.ok(isAbsolute(profile) && process.env.FROST_PROFILE_DIR)
  assert.equal(resolve(profile), resolve(process.env.FROST_PROFILE_DIR),
    'The latency run requires a dedicated Frost profile')
  const invoke = (name, args = {}) =>
    execute('return window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1])', name, args)
  const swarms = []
  const settings = await invoke('get_settings')
  const loadSettings = { ...settings, downloadLimitBps: 48 * 1024 }
  const rows = () => invoke('list_torrents')
  const isPartial = row => row.status === 'downloading' &&
    row.downloadedBytes > 0 && row.downloadedBytes < row.totalBytes
  const measure = (name, args, expected) => execute(`
    const [name, args, expected] = arguments;
    return (async () => {
      const start = performance.now();
      await window.__TAURI_INTERNALS__.invoke(name, args);
      const commandMs = performance.now() - start;
      if (!expected) return { commandMs };
      const selector = '[data-torrent-id="' + args.id + '"] .transfer-status';
      while (document.querySelector(selector)?.textContent !== expected) {
        if (performance.now() - start > 5000) throw new Error('Status did not become ' + expected);
        await new Promise(requestAnimationFrame);
      }
      const visibleMs = performance.now() - start;
      return { commandMs, visibleMs, afterCommandMs: visibleMs - commandMs };
    })();
  `, name, args, expected)
  function report(name, samples) {
    const result = Object.fromEntries(Object.keys(samples[0]).map(key => {
      const sorted = samples.map(sample => sample[key]).sort((a, b) => a - b)
      const percentile = p => Number(sorted[Math.ceil(p * sorted.length) - 1].toFixed(2))
      return [key, { median: percentile(0.5), p95: percentile(0.95) }]
    }))
    console.log(JSON.stringify({ name, samples: samples.length, ...result }))
  }
  try {
    await invoke('save_settings', { settings: { ...loadSettings, maxActiveDownloads: 4 } })
    for (let index = 0; index < 4; index++) {
      const swarm = await startSwarm({ holdSecondPiece: true, pieceCount: 128 })
      swarms.push(swarm)
      const metadata = join(resolve(profile), swarm.name + '.torrent')
      await writeFile(metadata, swarm.torrent)
      await invoke('add_torrent', { path: metadata })
    }
    await waitUntil(async () => (await rows()).filter(isPartial).length === 4,
      'four transfers were active with partial progress')
    const blocksBefore = swarms.reduce((total, swarm) => total + swarm.counters.blocks, 0)
    const args = { id: swarms[0].id }
    const pause = [], resume = [], details = [], move = []
    for (let index = 0; index < 24; index++) {
      pause.push(await measure('pause_torrent', args, 'Пауза'))
      resume.push(await measure('resume_torrent', args, 'Загрузка'))
      details.push(await measure('get_torrent_details', args))
    }
    assert.ok(swarms.reduce((total, swarm) => total + swarm.counters.blocks, 0) > blocksBefore,
      'the local seeds supplied data during the latency samples')
    await invoke('save_settings', { settings: { ...loadSettings, maxActiveDownloads: 2 } })
    for (let index = 0; index < 24; index++) {
      move.push(await measure('move_torrent', { id: swarms[3].id, position: 2 + index % 2 }))
    }
    for (const [name, samples] of Object.entries({ pause, resume, details, move })) report(name, samples)
    const trace = await readFile(join(profile, 'latency.csv'), 'utf8')
    for (const name of ['pause', 'resume', 'details', 'move']) {
      const samples = trace.trim().split(/\r?\n/).map(line => line.split(','))
        .filter(([command]) => command === name)
        .map(([, wait, hold]) => ({ lockWaitMs: Number(wait) / 1000, lockHoldMs: Number(hold) / 1000 }))
      assert.ok(samples.length >= 24, `missing backend samples for ${name}`)
      report(`${name}:backend`, samples)
    }

    await invoke('pause_torrent', args)
    await waitUntil(async () => (await rows()).some(isPartial), 'a download was active before termination')
    const pid = await getProcessId()
    process.kill(pid, 'SIGKILL')
    await waitUntil(() => !processIsRunning(pid), 'the QA process exited after forced termination')
    await command('DELETE', path).catch(() => {})
    path = undefined
    path = await openSession()
    await waitUntil(async () => {
      const restored = await rows().catch(error => {
        if (error.message.includes('Origin header is not a valid URL')) return []
        throw error
      })
      return swarms.every(swarm => restored.some(row => row.id === swarm.id)) &&
        restored.some(row => row.id === args.id && row.status === 'paused') &&
        restored.some(isPartial)
    }, 'restart restored the explicit pause and active progress')
    console.log('Forced termination recovery preserved all four transfers, the pause and partial progress.')
  } finally {
    await Promise.all(swarms.map(swarm => swarm.close()))
  }
}

async function verifyQueue() {
  const invoke = (name, args = {}) =>
    execute('return window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1])', name, args)
  const original = await invoke('get_settings')
  const cap = maxActiveDownloads => invoke('save_settings', { settings: { ...original, maxActiveDownloads } })
  const swarms = []
  const added = []
  const rows = async () => (await invoke('list_torrents')).filter(row => added.includes(row.id))
  const partial = row => row.status === 'downloading' && row.downloadedBytes > 0 && row.downloadedBytes < row.totalBytes
  try {
    await cap(1)
    for (let index = 0; index < 3; index++) {
      const swarm = await startSwarm({ holdSecondPiece: true, pieceCount: [2, 4, 3][index] })
      swarms.push(swarm)
      const metadata = join(resolve(profile), swarm.name + '.torrent')
      await writeFile(metadata, swarm.torrent)
      await invoke('add_torrent', { path: metadata })
      added.push(swarm.id)
    }
    await waitUntil(async () => {
      const [first, ...waiting] = await rows()
      return first?.id === added[0] && partial(first) &&
        waiting.map(row => row.id).join() === added.slice(1).join() &&
        waiting.every(row => row.status === 'queued' && row.downloadedBytes === 0)
    }, 'M12: one active download and two waiting in FIFO order')
    const [activeRow, ...queuedRows] = await rows()
    assert.ok(activeRow.peers > 0, 'M13: Frost reports a live peer during the download')
    assert.ok(queuedRows.every(row => row.peers === null),
      'M13: Frost reports unknown peer counts for queued torrents')
    assert.ok(swarms.slice(1).every(swarm => swarm.counters.pieceRequests.every(count => count === 0)))
    swarms[0].releaseSecondPiece()
    await waitUntil(async () => {
      const current = await rows()
      return current.some(row => row.id === added[0] && row.status === 'seeding') &&
        current.some(row => row.id === added[1] && partial(row)) &&
        current.some(row => row.id === added[2] && row.status === 'queued')
    }, 'M12: completion started only the next download')
    const sortCol = col => execute(`
      document.querySelector('.cols [data-sort-col="' + arguments[0] + '"]').click();
    `, col)
    const search = value => execute(`
      const field = document.getElementById('library-search');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, arguments[0]);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    `, value)
    const visible = () => execute(`
      return [...document.querySelectorAll('.transfer')]
        .map(row => row.dataset.torrentId).filter(id => arguments[0].includes(id));
    `, added)
    const filter = value => execute(`
      document.querySelector('#library-filter [data-filter="' + arguments[0] + '"]').click();
    `, value)
    await search(swarms[2].name.toUpperCase())
    await waitUntil(async () => (await visible()).join() === added[2], 'M22: search finds one torrent by name')
    await filter('downloading')
    await waitUntil(async () => (await visible()).length === 0, 'M22: search and status filter combine')
    await search('')
    await waitUntil(async () => (await visible()).join() === added[1], 'M22: clearing search keeps the status filter')
    await filter('completed')
    await waitUntil(async () => (await visible()).join() === added[0], 'M22: completed filter shows the finished torrent')
    await filter('all')
    await sortCol('totalBytes') // ascending by size
    await waitUntil(async () => (await visible()).join() === [added[0], added[2], added[1]].join(), 'M23: size ascending sorted numerically')
    await sortCol('totalBytes') // descending by size
    await waitUntil(async () => (await visible()).join() === [added[1], added[2], added[0]].join(), 'M23: size descending sorted numerically')
    await sortCol('totalBytes') // back to queue order
    await cap(2)
    await waitUntil(async () => (await rows()).filter(partial).length === 2,
      'M10: two independent downloads made partial progress while both remained active')
    assert.equal((await invoke('get_session_stats')).activeDownloads, 2,
      'session stats count both held downloads without counting completed seeds')
    const queueIds = async () => (await rows()).filter(row => row.queuePosition !== null).map(row => row.id)
    await invoke('move_torrent', { id: added[2], direction: 'up' })
    await waitUntil(async () => (await queueIds()).join() === [added[2], added[1]].join(),
      'direction IPC moves the torrent up by one position')
    await invoke('move_torrent', { id: added[1], position: 0 })
    assert.deepEqual(await queueIds(), [added[1], added[2]], 'numeric queue position remains supported')
    for (const swarm of swarms) swarm.releaseSecondPiece()
    await waitUntil(async () => {
      const current = await rows()
      return current.length === 3 && current.every(row => row.status === 'seeding')
    }, 'all three transfers completed')
    assert.equal((await invoke('get_session_stats')).activeDownloads, 0)
    for (const swarm of swarms) {
      for (const file of swarm.files) {
        assert.deepEqual(await readFile(join(await torrentOutput(swarm.id), file.name)), file.bytes)
      }
    }
    console.log('M10/M12: overlapping transfers, FIFO promotion and downloaded contents verified.')
  } finally {
    await Promise.all(swarms.map(swarm => swarm.close()))
    await invoke('save_settings', { settings: original })
  }
}

async function verifySpeedLimits() {
  const invoke = (name, args = {}) =>
    execute('return window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1])', name, args)
  const original = await invoke('get_settings')
  const limit = 256 * 1024
  const setLimits = (downloadLimitBps, uploadLimitBps) =>
    invoke('set_speed_limits', { downloadLimitBps, uploadLimitBps })
  const idle = (await invoke('list_torrents')).find(row => row.status === 'seeding')?.id
  assert.ok(idle, 'M23: an idle completed torrent is available for comparison')
  const swarm = await startSwarm({ pieceCount: 512 })
  let leecher
  const stats = () => invoke('get_session_stats')
  async function verifySpeedOrder(direction) {
    const field = direction === 'download' ? 'downloadBps' : 'uploadBps'
    await waitUntil(async () => {
      const rows = await invoke('list_torrents')
      const active = rows.find(row => row.id === swarm.id)
      if (!active || active[field] <= 0 || !rows.some(row => row.id === idle && row[field] === 0) ||
        (await stats())[field] <= 0) return false
      assert.ok(active.peers > 0, `M13: active ${direction} counts the connected test peer`)
      assert.equal(active.etaSeconds, direction === 'download'
        ? Math.ceil((active.totalBytes - active.downloadedBytes) / active.downloadBps) : null, 'M14: ETA matches transfer state and speed')
      if (active.downloadedBytes > 0) {
        assert.equal(active.ratio, active.uploadedBytes / active.downloadedBytes, 'M14: ratio matches byte counters')
      }
      return true
    }, `M24: Frost reports active ${direction} speed and an idle torrent reports zero`)
    if (direction === 'download') {
      await execute('document.querySelector(\'.cols [data-sort-col="downloadBps"]\').click()')
      const order = () => execute(`
        return [...document.querySelectorAll('.transfer')].map(row => row.dataset.torrentId)
          .filter(id => arguments[0].includes(id)).join();
      `, [idle, swarm.id])
      await waitUntil(async () => await order() === [idle, swarm.id].join(),
        `M23: ascending ${direction} speed puts the idle torrent first`)
      await execute('document.querySelector(\'.cols [data-sort-col="downloadBps"]\').click()')
      await waitUntil(async () => await order() === [swarm.id, idle].join(),
        `M23: descending ${direction} speed puts the active torrent first`)
      await execute('document.querySelector(\'.cols [data-sort-col="downloadBps"]\').click()')
    }
  }
  async function measureLimited(counter, direction) {
    await waitUntil(() => counter() > 0, `M11: ${direction} began`)
    await verifySpeedOrder(direction)
    await delay(1500)
    const sampleDownload = () => execute(`
      return window.__TAURI_INTERNALS__.invoke('get_session_stats').then(stats => ({
        elapsedMs: performance.now(),
        receivedBytes: stats.downloadedBytes,
        engineBps: stats.downloadBps,
        toolbar: document.querySelector('.library-subtitle')?.textContent?.trim(),
      }))
    `)
    let previous = direction === 'download' ? await sampleDownload() : null
    const before = counter()
    const start = performance.now()
    if (previous) {
      for (let interval = 0; interval < 4; interval++) {
        await delay(1000)
        const current = await sampleDownload()
        const elapsedMs = current.elapsedMs - previous.elapsedMs
        console.log('M11 download sample', JSON.stringify({
          elapsedMs,
          receivedBps: Math.round((current.receivedBytes - previous.receivedBytes) * 1000 / elapsedMs),
          engineBps: current.engineBps,
          toolbar: current.toolbar,
        }))
        previous = current
      }
    } else {
      await delay(4000)
    }
    const rate = (counter() - before) * 1000 / (performance.now() - start)
    assert.ok(rate >= limit * 0.5 && rate <= limit * 1.35, `${direction}: measured ${rate} B/s`)
    return Math.round(rate)
  }
  async function measureRemoval(counter, direction) {
    const before = counter()
    const start = performance.now()
    await waitUntil(() => counter() - before >= 1024 * 1024, `M11: ${direction} continued after clearing`)
    const rate = (counter() - before) * 1000 / (performance.now() - start)
    assert.ok(rate > limit * 1.5, `${direction}: measured ${rate} B/s after clearing`)
    return Math.round(rate)
  }
  try {
    const initialStats = await stats()
    await setLimits(limit, 0)
    const metadata = join(resolve(profile), swarm.name + '.torrent')
    await writeFile(metadata, swarm.torrent)
    await invoke('add_torrent', { path: metadata })
    const download = () => swarm.counters.blocks * 16384
    const cappedDown = await measureLimited(download, 'download')
    await setLimits(0, limit)
    const clearDown = await measureRemoval(download, 'download')
    await waitUntil(async () => (await invoke('list_torrents')).some(row => row.id === swarm.id && row.status === 'seeding'),
      'M11: Frost completed the download and started seeding')
    assert.equal((await stats()).downloadedBytes - initialStats.downloadedBytes, download(),
      'M24: Frost download counter matches the payload sent by the seed')
    const beforeUpload = (await stats()).uploadedBytes
    leecher = await startLeecher(await invoke('qa_peer_port'), swarm)
    const cappedUp = await measureLimited(leecher.bytes, 'upload')
    await setLimits(0, 0)
    const clearUp = await measureRemoval(leecher.bytes, 'upload')
    await leecher.done
    await waitUntil(async () => (await stats()).uploadedBytes - beforeUpload === leecher.bytes(),
      'M24: Frost upload counter matches the payload received by the peer')
    console.log(`M11: download ${cappedDown} → ${clearDown} B/s, upload ${cappedUp} → ${clearUp} B/s.`)
  } finally {
    leecher?.close()
    await swarm.close()
    await setLimits(original.downloadLimitBps, original.uploadLimitBps)
  }
}

async function verifyCapacity() {
  const invoke = (name, args = {}) =>
    execute('return window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1])', name, args)
  const total = 500
  const activeCount = 20
  const swarms = []
  const settings = await invoke('get_settings')
  const writeTorrent = async (name, bytes) => {
    const file = join(resolve(profile), name + '.torrent')
    await writeFile(file, bytes)
    return invoke('add_torrent', { path: file })
  }
  try {
    await invoke('save_settings', {
      settings: { ...settings, maxActiveDownloads: activeCount, notifications: false },
    })
    for (let index = 0; index < activeCount; index++) {
      const swarm = await startSwarm({ holdSecondPiece: true })
      swarms.push(swarm)
      await writeTorrent(swarm.name, swarm.torrent)
    }

    const payload = Buffer.from('Frost capacity fixture')
    const digest = createHash('sha1').update(payload).digest()
    let last
    for (let index = activeCount; index < total; index++) {
      const name = `Frost-Capacity-${index}`
      last = await writeTorrent(name, encode({
        info: { name, length: payload.length, 'piece length': 16384, pieces: digest, private: 1 },
      }))
    }
    const rows = () => invoke('list_torrents')
    await waitUntil(async () => {
      const current = await rows()
      return current.length === total &&
        current.filter(row => row.status === 'queued').length === total - activeCount &&
        current.filter(row => row.status === 'downloading' &&
          row.downloadedBytes > 0 && row.downloadedBytes < row.totalBytes).length === activeCount
    }, 'Q05/Q06: all 500 records are present and 20 independent transfers made progress')
    assert.equal((await invoke('get_session_stats')).activeDownloads, activeCount)
    assert.ok(swarms.every(swarm => swarm.counters.blocks === 1))
    await waitUntil(() => execute('return document.querySelectorAll(".transfer").length === arguments[0]', total),
      'Q06: the library rendered all 500 records')
    await execute(`
      const input = document.getElementById('library-search');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, arguments[0]);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    `, last.name)
    await waitUntil(() => execute(`
      const matches = document.querySelectorAll('.transfer');
      return matches.length === 1 && matches[0].dataset.torrentId === arguments[0];
    `, last.id), 'Q06: search isolated the requested queued transfer')
    await selectTorrent(last.id)
    await clickButton('Удалить торрент и файлы')
    await clickButton('Убрать из списка, сохранив файлы')
    await waitUntil(async () => (await rows()).length === total - 1,
      'Q06: a library action removed the selected record')
    assert.ok(!(await rows()).some(row => row.id === last.id))
    console.log('Q05/Q06: 20 simultaneous transfers made progress, 500 records rendered, and search and removal worked.')
  } finally {
    await Promise.all(swarms.map(swarm => swarm.close()))
  }
}

async function verifyPeerOutage() {
  const swarm = await startSwarm({ holdSecondPiece: true })
  const metadata = join(resolve(profile), swarm.name + '.torrent')
  const snapshot = () => execute(`
    return window.__TAURI_INTERNALS__.invoke('list_torrents').then(rows =>
      rows.find(row => row.id === arguments[0]));
  `, swarm.id)
  try {
    await writeFile(metadata, swarm.torrent)
    await execute('return window.__TAURI_INTERNALS__.invoke("add_torrent", { path: arguments[0] })', metadata)
    const partial = await waitUntil(async () => {
      const row = await snapshot()
      return row?.downloadedBytes > 0 && row.downloadedBytes < row.totalBytes &&
        swarm.counters.pieceRequests[1] > 0 && row
    }, 'Q08: Frost saved one piece before losing the seed')
    swarm.setSeedOnline(false)
    await waitUntil(() => swarm.connectedPeers() === 0, 'Q08: seed connections closed')
    swarm.releaseSecondPiece()
    await delay(1000)
    assert.equal((await snapshot()).downloadedBytes, partial.downloadedBytes)
    assert.equal(swarm.counters.blocks, 1)

    swarm.setSeedOnline(true)
    await waitUntil(async () => (await snapshot())?.status === 'seeding',
      'Q08: download resumed after the seed came back', 90_000)
    assert.equal(swarm.counters.blocks, 2, 'Frost reused the first verified piece')
    for (const file of swarm.files) {
      assert.deepEqual(await readFile(join(await torrentOutput(swarm.id), file.name)), file.bytes)
    }
    console.log('Q08: Frost recovered on its own after a seed outage and both payloads match.')
  } finally {
    await swarm.close()
  }
}

async function verifyFullDisk(reserve) {
  assert.ok(isAbsolute(reserve) && basename(reserve) === 'frost-disk-full.reserve',
    'Q08: provide the absolute path to the reserve file on the isolated volume')
  const downloadDir = dirname(reserve)
  const swarm = await startSwarm({ pieceCount: 128 })
  const metadata = join(resolve(profile), swarm.name + '.torrent')
  const invoke = (name, args = {}) =>
    execute('return window.__TAURI_INTERNALS__.invoke(arguments[0], arguments[1])', name, args)
  const snapshot = async () => (await invoke('list_torrents')).find(row => row.id === swarm.id)
  try {
    const space = await statfs(downloadDir)
    const totalBytes = swarm.files.reduce((sum, file) => sum + file.bytes.length, 0)
    assert.ok(space.bavail * space.bsize < totalBytes, 'Q08: the test volume has less free space than the payload')
    await writeFile(metadata, swarm.torrent)
    let problem
    try {
      await invoke('add_torrent', { path: metadata, downloadDir })
    } catch (error) {
      problem = error.message
    }
    if (!problem) {
      problem = await waitUntil(async () => {
        const row = await snapshot()
        return row?.status === 'error' && row.error
      }, 'Q08: the torrent entered an error state when the volume filled')
    }
    assert.match(problem, /os error (39|112)\b/i, 'Q08: Windows reported insufficient disk space')
    assert.ok((await invoke('get_session_stats')).activeDownloads === 0,
      'Q08: the failed download freed its active slot')

    await unlink(reserve)
    if (await snapshot()) {
      await invoke('recheck_torrent', { id: swarm.id })
    } else {
      await invoke('add_torrent', { path: metadata, downloadDir })
    }
    await waitUntil(async () => (await snapshot())?.status === 'seeding',
      'Q08: the download completed after freeing space and retrying')
    for (const file of swarm.files) {
      assert.deepEqual(await readFile(join(await torrentOutput(swarm.id), file.name)), file.bytes)
    }
    console.log('Q08: the full-volume error was reported and retry after freeing space verified every payload.')
  } finally {
    await swarm.close()
  }
}

async function verifyMagnetLaunch(swarm) {
  const consent = () => execute('return !!document.querySelector("#magnet-consent-title")')
  await assert.rejects(access(join(resolve(profile), 'downloads')), { code: 'ENOENT' })
  // associations.smoke.ps1 exercises cold argv delivery outside WebDriver.
  assert.equal(await consent(), false)
  const initial = await tray()
  assert.equal(initial.visible, true)
  await clickButton('Закрыть')
  await waitUntil(async () => !(await tray()).visible, 'Frost hid in the tray before warm launch')
  await promisify(execFile)(binary, [swarm.magnet], { windowsHide: true, timeout: 10000 })
  await waitUntil(consent, 'magnet reached the existing instance on warm launch')
  await waitUntil(async () => (await tray()).visible, 'warm launch restored the main window')
  assert.deepEqual(await tray(), initial, 'the original Frost process handled the magnet')
  assert.equal(swarm.counters.announces, 0)
  await execute('document.querySelector("dialog[open] .dialog-actions .add").click()')
  await waitUntil(() => execute('return !!document.querySelector(".torrent-preview-name")'),
    'loopback seed supplied metadata')
  await execute('document.querySelector("dialog[open] input[type=checkbox]").click()')
  await clickButton('Скачать')
  await waitUntil(() => execute('return document.querySelector(".transfer progress")?.value === 100'),
    'selected file completed')
  const output = await torrentOutput(swarm.id)
  assert.deepEqual(await readFile(join(output, swarm.files[1].name)), swarm.files[1].bytes)
  await assert.rejects(access(join(output, swarm.files[0].name)), { code: 'ENOENT' })
  assert.equal(await consent(), false, 'no duplicate magnet prompt')
  console.log('Magnet forwarding, lazy download folder and selected payload verified.')
}

let scenarioFailed = false
let magnetSwarm
try {
  if (profile && process.env.FROST_MAGNET_ONLY === '1') magnetSwarm = await startSwarm()
  path = await openSession()
  const deadline = Date.now() + 15000
  let windowText
  do {
    windowText = await execute('return { title: document.title, heading: document.querySelector("main h2")?.textContent }')
    if (windowText?.heading) break
    await delay(250)
  } while (Date.now() < deadline)
  assert.equal(windowText?.title, 'Frost')
  assert.deepEqual(windowText, { title: 'Frost', heading: 'Библиотека пуста' })
  if (magnetSwarm) await verifyMagnetLaunch(magnetSwarm)
  const initial = await isMaximized()
  await clickButton('Развернуть или восстановить')
  await waitForMaximized(!initial)
  await clickButton('Развернуть или восстановить')
  await waitForMaximized(initial)
  console.log('Frost displayed the empty library, maximized, and restored successfully.')
  if (profile && !magnetSwarm) {
    if (dht) {
      try {
        const magnet = `magnet:?xt=urn:btih:${dht.swarm.id}`
        await execute(`
          window.frostQaDhtAdd = { finished: false };
          window.__TAURI_INTERNALS__.invoke('add_magnet', { magnet: arguments[0] }).then(
            () => { window.frostQaDhtAdd = { finished: true }; },
            error => { window.frostQaDhtAdd = { finished: true, error: String(error) }; },
          );
        `, magnet)
        await waitUntil(async () => {
          const result = await execute('return window.frostQaDhtAdd')
          assert.equal(result.error, undefined, `M09: Frost accepted the trackerless magnet. Fixture queries: ${JSON.stringify(dht.queries)}`)
          return result.finished
        }, 'M09: trackerless magnet metadata resolved', 90000)
        console.log('M09: trackerless metadata resolved.')
        await waitUntil(() => execute(`
          return window.__TAURI_INTERNALS__.invoke("list_torrents").then(rows =>
            rows.some(row => row.id === arguments[0] && row.status === 'seeding'));
        `, dht.swarm.id), 'M09: trackerless DHT download completed')
        assert.ok(dht.queries.matched > 0)
        assert.equal(dht.swarm.counters.announces, 0)
        for (const file of dht.swarm.files) {
          assert.deepEqual(await readFile(join(await torrentOutput(dht.swarm.id), file.name)), file.bytes)
        }
        console.log('M09: trackerless magnet found its peer via DHT and payloads match.')
      } finally {
        console.log('M09: DHT fixture queries and replies:', JSON.stringify(dht.queries))
        console.log('M09: local seed connections, metadata and pieces:', JSON.stringify(dht.swarm.counters))
      }
    } else if (process.env.FROST_QA_TLS_CERT || process.env.FROST_QA_TLS_PFX) {
      await verifySingleTracker('HTTPS')
    } else if (process.env.FROST_MSE_ONLY === '1') {
      await verifyMse()
    } else if (process.env.FROST_UDP_ONLY === '1') {
      await verifySingleTracker('UDP')
    } else if (process.env.FROST_RECOVERY_ONLY === '1') {
      await verifyDownload()
    } else if (process.env.FROST_LATENCY_ONLY === '1') {
      await measureActiveLibrary()
    } else if (process.env.FROST_IPC_SELECTION_ONLY === '1') {
      await verifySelection()
    } else if (process.env.FROST_ACTIONS_ONLY === '1') {
      await verifyTorrentActions()
    } else if (process.env.FROST_I11_ONLY === '1') {
      await verifyQueue()
      await verifySpeedLimits()
      console.log('M22/M23/M24: library search, filters, sorting and transfer statistics verified.')
    } else if (process.env.FROST_CAPACITY_ONLY === '1') {
      await verifyCapacity()
    } else if (process.env.FROST_OUTAGE_ONLY === '1') {
      await verifyPeerOutage()
    } else if (process.env.FROST_DISK_FULL_RESERVE) {
      await verifyFullDisk(process.env.FROST_DISK_FULL_RESERVE)
    } else {
      if (process.env.FROST_I08_ONLY !== '1') {
        await verifyDownload()
        await verifyTorrentActions()
        await verifyQueue()
        await verifySpeedLimits()
      }
      await verifyBackground()
    }
  }
} catch (error) {
  scenarioFailed = true
  throw error
} finally {
  try {
    if (path) await command('DELETE', path)
  } catch (error) {
    if (!scenarioFailed) throw error
    console.error('WebDriver cleanup failed:', error.message)
  } finally {
    await dht?.close()
    await magnetSwarm?.close()
  }
}

