import assert from 'node:assert/strict'
import test from 'node:test'
import { guestAddress, guestCommands } from './guest-webview.mjs'
import { webdriverCapabilities, webdriverRequest, webdriverTimeout } from './webdriver.mjs'

test('WebDriver capabilities preserve the native application and its launch arguments', () => {
  const original = process.env.FROST_EDGE_DIRECT
  const application = 'C:\\Program Files\\Frost\\frost.exe'
  const args = ['--background']
  try {
    delete process.env.FROST_EDGE_DIRECT
    assert.deepEqual(webdriverCapabilities(application, args), {
      'tauri:options': { application, args },
    })
    process.env.FROST_EDGE_DIRECT = '1'
    assert.deepEqual(webdriverCapabilities(application, args), {
      browserName: 'webview2',
      'ms:edgeChromium': true,
      'ms:edgeOptions': { binary: application, args },
    })
  } finally {
    if (original === undefined) delete process.env.FROST_EDGE_DIRECT
    else process.env.FROST_EDGE_DIRECT = original
  }
})

test('only direct WebView2 session creation has a cold-start allowance', () => {
  const original = process.env.FROST_EDGE_DIRECT
  try {
    delete process.env.FROST_EDGE_DIRECT
    assert.equal(webdriverTimeout('POST', '/session'), 20_000)
    process.env.FROST_EDGE_DIRECT = '1'
    assert.equal(webdriverTimeout('POST', '/session'), 65_000)
    assert.equal(webdriverTimeout('POST', '/session/id/execute/sync'), 20_000)
    assert.equal(webdriverTimeout('DELETE', '/session/id'), 20_000)
  } finally {
    if (original === undefined) delete process.env.FROST_EDGE_DIRECT
    else process.env.FROST_EDGE_DIRECT = original
  }
})

test('WebDriver preserves JSON values and protocol error codes', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'http://localhost/session/id')
    assert.equal(options.method, 'POST')
    assert.deepEqual(JSON.parse(options.body), { args: [] })
    return Response.json({ value: false })
  })
  assert.equal(await webdriverRequest('http://localhost', 'POST', '/session/id', { args: [] }), false)
  fetch.mock.mockImplementation(async () => Response.json({
    value: { error: 'no such window', message: 'closed' },
  }, { status: 404 }))
  await assert.rejects(webdriverRequest('http://localhost', 'GET', '/session/id'), {
    webdriverCode: 'no such window', message: /GET .*closed/,
  })
})

const options = { binary: 'C:\\OEM\\frost.exe', args: ['--background'] }
const body = { capabilities: { alwaysMatch: { 'ms:edgeOptions': options } } }

test('a complete port file can select only a local WebView2 endpoint', () => {
  const endpoint = '/devtools/browser/6816ba2c-52e2-46ac-b80f-80d577744510'
  assert.equal(guestAddress('42501\r\n' + endpoint), '127.0.0.1:42501')
  for (const data of ['', '42501', '0\n' + endpoint, '65536\n' + endpoint,
    '10.0.0.1:9222\n' + endpoint, '9222\nother']) assert.equal(guestAddress(data), null)
})

test('attaches once per isolated launch, preserves arguments and releases on restart', async () => {
  let starts = 0, stops = 0
  const command = guestCommands(async (method, path, data) => {
    if (path.endsWith('/execute/sync')) return true
    if (path !== '/session') return path
    assert.deepEqual(data.capabilities.alwaysMatch, {
      browserName: 'webview2',
      'ms:edgeOptions': { debuggerAddress: '127.0.0.1:41234' },
    })
    return { sessionId: String(starts) }
  }, 'isolated', async (profile, supplied) => {
    assert.equal(profile, 'isolated')
    assert.deepEqual(supplied, options)
    starts++
    return { address: '127.0.0.1:41234', stop: async () => { stops++ } }
  })
  for (const id of [1, 2]) {
    const session = await command('POST', '/session', body)
    assert.equal(session.sessionId, String(id))
    await assert.rejects(command('POST', '/session', body), /still active/)
    await command('DELETE', '/session/' + id + '/cookie')
    assert.equal(stops, id - 1)
    await command('DELETE', '/session/' + id)
    assert.equal(stops, id)
  }
})

test('failed attach and failed DELETE release the owned child', async () => {
  let stops = 0
  const command = guestCommands(async (method, path) => {
    if (path.endsWith('/execute/sync')) return true
    if (stops === 0 || method === 'DELETE') throw new Error('driver error')
    return { sessionId: 'test' }
  }, 'isolated', async () => ({ address: '127.0.0.1:41234', stop: async () => { stops++ } }))
  await assert.rejects(command('POST', '/session', body), /driver error/)
  await command('POST', '/session', body)
  await assert.rejects(command('DELETE', '/session/test'), /driver error/)
  assert.equal(stops, 2)
})

test('selects main even if the hidden tray is the first attached window', async () => {
  let selected = 'tray'
  const command = guestCommands(async (method, path, data) => {
    if (path === '/session') return { sessionId: 'two' }
    if (path.endsWith('/window/handles')) return ['tray', 'main']
    if (path.endsWith('/window')) selected = data.handle
    if (path.endsWith('/execute/sync')) {
      assert.match(data.script, /currentWindow.*label.*"main"/)
      return selected === 'main'
    }
  }, 'isolated', async () => ({ address: '127.0.0.1:41234', stop: async () => {} }))
  await command('POST', '/session', body)
  assert.equal(selected, 'main')
  await command('DELETE', '/session/two')
})
