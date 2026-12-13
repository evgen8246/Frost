import assert from 'node:assert/strict'
import test from 'node:test'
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

test('the guest driver receives only the selected Frost profile and automation settings', async () => {
  const { edgeEnvironment } = await import('./edge-process.mjs')
  const { tmpdir } = await import('node:os')
  const source = {
    PATH: 'tools', FROST_PROFILE_DIR: 'old', Frost_Qa_TLS_PASSWORD: 'credential',
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: 'old', WebView2_User_Data_Folder: 'old',
    TAURI_AUTOMATION: 'false',
  }
  const expected = { PATH: 'tools', TAURI_AUTOMATION: 'true', TAURI_WEBVIEW_AUTOMATION: 'true' }
  assert.deepEqual(edgeEnvironment(undefined, source), expected)
  assert.deepEqual(edgeEnvironment(tmpdir(), source), { ...expected, FROST_PROFILE_DIR: tmpdir() })
  assert.throws(() => edgeEnvironment('relative', source), /absolute/)
  assert.equal(source.FROST_PROFILE_DIR, 'old')
})
