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
