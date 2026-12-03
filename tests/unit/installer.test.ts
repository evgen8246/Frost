import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

test('NSIS quotes the executable and source identically on install and removal', () => {
  const hooks = readFileSync('src-tauri/installer-hooks.nsh', 'utf8')
  const command = '"$INSTDIR\\${MAINBINARYNAME}.exe" "%1"'
  for (const type of ['Torrent', 'Magnet']) {
    const key = `"Software\\Classes\\Frost.${type}\\shell\\open\\command" ""`
    expect(hooks).toContain(`WriteRegStr HKCU ${key} '${command}'`)
    expect(hooks.replaceAll('\r\n', '\n')).toContain(`ReadRegStr $0 HKCU ${key}\n  \${If} $0 == '${command}'`)
  }
})
