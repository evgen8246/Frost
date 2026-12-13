import { guestCommands } from './guest-webview.mjs'

export function webdriverCapabilities(application, args = []) {
  if (process.env.FROST_EDGE_DIRECT === '1') {
    return {
      browserName: 'webview2',
      'ms:edgeChromium': true,
      'ms:edgeOptions': { binary: application, args },
    }
  }
  return { 'tauri:options': { application, args } }
}

// A cold WebView2 launch in the Windows guest can outlast an ordinary UI command.
// This deadline controls the transport only. Q01 measures launch time separately.
export function webdriverTimeout(method, path) {
  return method === 'POST' && path === '/session' && process.env.FROST_EDGE_DIRECT === '1'
    ? 65_000 : 20_000
}

export async function webdriverRequest(base, method, path, body) {
  const timeout = webdriverTimeout(method, path)
  const start = performance.now()
  let response, data
  try {
    response = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    })
    data = await response.json()
  } catch (cause) {
    const elapsed = Math.round(performance.now() - start)
    throw new Error(`WebDriver ${method} ${path} after ${elapsed} ms (limit ${timeout} ms): ${cause.message}`, { cause })
  }
  if (!response.ok) {
    const error = new Error(`WebDriver ${method} ${path}: ${data.value?.message ?? response.status}`)
    error.webdriverCode = data.value?.error
    throw error
  }
  return data.value
}

export function webdriverCommands(base, profile) {
  const request = (method, path, body) => webdriverRequest(base, method, path, body)
  if (process.env.FROST_GUEST_ATTACH !== '1' || process.env.FROST_EDGE_DIRECT !== '1') return request
  return guestCommands(request, profile)
}
