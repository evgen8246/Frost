import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

test('Frost installs signed updates in quiet mode without WebView installer permissions', () => {
  const config = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'))
  expect(config.plugins.updater.windows.installMode).toBe('quiet')
  expect(config.plugins.updater.requireSignedVersion).toBe(true)
  expect(config.bundle.windows.nsis.displayLanguageSelector).toBe(false)
  for (const label of ['main', 'tray']) {
    const permissions = JSON.parse(readFileSync(`src-tauri/capabilities/${label}.json`, 'utf8')).permissions
    expect(permissions.some((permission: string) => permission.startsWith('updater:'))).toBe(false)
  }
})

test('upgrades retain the per-user profile identity', () => {
  const config = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'))
  expect(config.identifier).toBe('app.frost.torrent')
  expect(config.bundle.windows.nsis.installMode).toBe('currentUser')
  const hooks = readFileSync('src-tauri/installer-hooks.nsh', 'utf8')
  expect(hooks).toMatch(/\$UpdateMode <> 1\s+\$\{AndIf\}[^\n]+--background/)
  expect(hooks).not.toMatch(/^\s*(Delete|RMDir)\s+.*\$(LOCAL)?APPDATA/im)
})

test('shared registrations are removed only after both handlers are gone', () => {
  const hooks = readFileSync('src-tauri/installer-hooks.nsh', 'utf8').replaceAll('\r\n', '\n')
  const guard = hooks.split('  ${If} $0 == ""\n  ${AndIf} $1 == ""')[1]?.split('\n  ${EndIf}')[0]
  expect(guard).toContain('DeleteRegKey HKCU "Software\\Frost\\Capabilities"')
  expect(guard).toContain('DeleteRegKey HKCU "Software\\Classes\\AppUserModelId\\app.frost.torrent"')
})

test('NSIS quotes the executable and source identically on install and removal', () => {
  const hooks = readFileSync('src-tauri/installer-hooks.nsh', 'utf8')
  const command = '"$INSTDIR\\${MAINBINARYNAME}.exe" "%1"'
  for (const type of ['Torrent', 'Magnet']) {
    const key = `"Software\\Classes\\Frost.${type}\\shell\\open\\command" ""`
    expect(hooks).toContain(`WriteRegStr HKCU ${key} '${command}'`)
    expect(hooks.replaceAll('\r\n', '\n')).toContain(`ReadRegStr $0 HKCU ${key}\n  \${If} $0 == '${command}'`)
  }
})
