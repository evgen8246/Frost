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
