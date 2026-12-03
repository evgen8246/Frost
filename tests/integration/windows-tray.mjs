import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const runFile = promisify(execFile)

async function runScript(name, args) {
  const script = fileURLToPath(new URL(name, import.meta.url))
  return runFile(process.env.FROST_TRAY_PWSH ?? 'powershell.exe', [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, ...args,
  ], { windowsHide: true, timeout: 35_000, encoding: 'utf8' })
}

export async function useNativeTray(label, inspectOnly = false) {
  await runScript('./tray-menu.ps1', ['-Label', label, ...(inspectOnly ? ['-InspectOnly'] : [])])
}

export async function nativeProfilePid(binary, profile) {
  const { stdout } = await runScript('./tray.ps1', ['-Binary', binary, '-Profile', profile])
  const { pid } = JSON.parse(stdout)
  if (!pid) throw new Error('No running Frost process owns the isolated profile')
  return pid
}

export async function verifyNativeNotification(name) {
  const { stdout } = await runScript('./notification-center.ps1', ['-TorrentName', name])
  console.log(stdout.trim())
}
