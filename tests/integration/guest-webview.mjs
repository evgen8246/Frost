// The disposable Windows guest cannot reliably pass EdgeDriver's startup
// switches through to WebView2. Own the test process and attach to its port.
import { spawn } from 'node:child_process'
import { access, mkdtemp, readFile } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

export function guestAddress(contents) {
  const [port, endpoint] = contents.split(/\r?\n/)
  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535 ||
      !/^\/devtools\/browser\/[a-f0-9-]+$/i.test(endpoint)) return null
  return '127.0.0.1:' + port
}

async function startGuestWebView(profile, { binary, args }) {
  if (process.platform !== 'win32' || !isAbsolute(profile) || !isAbsolute(binary)) {
    throw new Error('Guest WebView2 requires an isolated Windows profile and executable')
  }
  await access('C:\\OEM\\qa-login-password')
  const folder = await mkdtemp(join(profile, 'webview-'))
  const child = spawn(binary, args, {
    env: {
      ...process.env,
      FROST_PROFILE_DIR: profile,
      WEBVIEW2_USER_DATA_FOLDER: folder,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-address=127.0.0.1 --remote-debugging-port=0',
    },
    stdio: 'ignore',
  })
  let failure
  child.once('error', error => { failure = error })
  const exited = new Promise(resolve => child.once('close', resolve))
  const terminate = () => {
    if (child.pid && child.exitCode === null && child.signalCode === null) child.kill()
  }
  process.once('exit', terminate)
  async function stop() {
    terminate()
    await exited
    process.off('exit', terminate)
  }
  try {
    const deadline = Date.now() + 45_000
    const path = join(folder, 'EBWebView', 'DevToolsActivePort')
    while (Date.now() < deadline) {
      if (failure) throw failure
      if (child.exitCode !== null) throw new Error('Frost exited before WebView2 was ready')
      const contents = await readFile(path, 'utf8').catch(error => {
        if (error.code !== 'ENOENT' && error.code !== 'EBUSY') throw error
        return ''
      })
      const address = guestAddress(contents)
      if (address) return { address, stop }
      await delay(150)
    }
    throw new Error("Guest WebView2: DevToolsActivePort file doesn't exist or is incomplete")
  } catch (error) {
    await stop()
    throw error
  }
}

async function selectMain(request, path) {
  const isMain = () => request('POST', path + '/execute/sync', {
    script: 'return window.__TAURI_INTERNALS__?.metadata?.currentWindow?.label === "main"',
    args: [],
  })
  const deadline = Date.now() + 15_000
  do {
    if (await isMain()) return
    const handles = await request('GET', path + '/window/handles')
    if (handles.length > 1) {
      for (const handle of handles) {
        await request('POST', path + '/window', { handle })
        if (await isMain()) return
      }
    }
    await delay(150)
  } while (Date.now() < deadline)
  throw new Error('EdgeDriver could not select the main Frost window')
}

// Each test script owns at most one session. Never touch the real logon profile.
export function guestCommands(request, profile, launch = startGuestWebView) {
  let active
  return async (method, path, body) => {
    if (method === 'POST' && path === '/session') {
      if (active) throw new Error('Previous guest session is still active')
      const app = await launch(profile, body.capabilities.alwaysMatch['ms:edgeOptions'])
      try {
        const session = await request(method, path, { capabilities: { alwaysMatch: {
          browserName: 'webview2',
          'ms:edgeOptions': { debuggerAddress: app.address },
        } } })
        if (!session?.sessionId) throw new Error('Missing guest WebDriver session ID')
        const sessionPath = '/session/' + session.sessionId
        try {
          await selectMain(request, sessionPath)
        } catch (error) {
          await request('DELETE', sessionPath).catch(() => {})
          throw error
        }
        active = { path: sessionPath, stop: app.stop }
        return session
      } catch (error) {
        await app.stop()
        throw error
      }
    }
    if (method === 'DELETE' && active?.path === path) {
      try {
        return await request(method, path, body)
      } finally {
        const app = active
        active = undefined
        await app.stop()
      }
    }
    return request(method, path, body)
  }
}
