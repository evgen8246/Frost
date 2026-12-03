import assert from 'node:assert/strict'
import test from 'node:test'
import { webdriverCapabilities } from './webdriver.mjs'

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
