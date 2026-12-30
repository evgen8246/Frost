# Run with pwsh from the repository root after installing the NSIS candidate.
param([string]$Node = 'node', [string]$Binary)

$ErrorActionPreference = 'Stop'
trap {
    $detail = $_.Exception.Message.Replace('%', '%25').Replace("`r", '%0D').Replace("`n", '%0A')
    Write-Host "::error title=Installed probe $($MyInvocation.MyCommand.Name)::$detail"
    break
}
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
Add-Type @'
using System;
using System.Runtime.InteropServices;
public class Shell {
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
  struct Info {
    public int size, mask;
    public IntPtr hwnd;
    public string verb, file, parameters, directory;
    public int show;
    public IntPtr instance, list;
    public string progId;
    public IntPtr key;
    public int hotkey;
    public IntPtr icon, process;
  }
  [DllImport("shell32", CharSet=CharSet.Unicode, SetLastError=true)]
  static extern bool ShellExecuteExW(ref Info info);
  [DllImport("kernel32")]
  static extern int GetProcessId(IntPtr process);
  [DllImport("kernel32")]
  static extern bool CloseHandle(IntPtr process);
  public static int Open(string source, string id) {
    // CLASSNAME | NOASYNC | NOCLOSEPROCESS
    var info = new Info { size=Marshal.SizeOf<Info>(), mask=0x141, file=source, progId=id, verb="open", show=1 };
    if (!ShellExecuteExW(ref info)) throw new System.ComponentModel.Win32Exception();
    if (info.process == IntPtr.Zero) throw new InvalidOperationException("No launch process");
    try { return GetProcessId(info.process); }
    finally { CloseHandle(info.process); }
  }
}
'@
function Find-Preview($name, $kind) {
    $consented = $false
    $deadline = (Get-Date).AddSeconds(40)
    do {
        Start-Sleep -Milliseconds 300
        $app.Refresh()
        $handle = $app.MainWindowHandle
        if ($handle -eq [IntPtr]::Zero) { continue }
        $root = [Windows.Automation.AutomationElement]::FromHandle($handle)
        $items = $root.FindAll([Windows.Automation.TreeScope]::Descendants, [Windows.Automation.Condition]::TrueCondition)
        $names = $items | ForEach-Object { $_.Current.Name }
        if ($kind -eq 'Magnet' -and !$consented) {
            if ($names -contains $name) { throw 'Magnet metadata appeared before consent.' }
            $confirm = $items | Where-Object {
                $_.Current.Name -eq 'Получить метаданные' -and
                $_.Current.ControlType -eq [Windows.Automation.ControlType]::Button
            } | Select-Object -First 1
            if ($confirm) {
                $confirm.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
                $consented = $true
            }
            continue
        }
        if ($names -contains $name -and $names -contains 'Отмена') {
            return $items | Where-Object { $_.Current.Name -eq 'Отмена' } | Select-Object -First 1
        }
    } while ((Get-Date) -lt $deadline)
    $stats = 'fixture unavailable'
    if (!$seed.HasExited) {
        $seed.StandardInput.WriteLine('stats')
        $reply = $seed.StandardOutput.ReadLineAsync()
        if ($reply.Wait(2000)) { $stats = $reply.Result }
    }
    throw "Missing $kind preview $name. Consent invoked=$consented. Magnet fixture $stats"
}
$exe = if ($Binary) {
    (Resolve-Path -LiteralPath $Binary).Path
} else {
    Join-Path (Get-Item 'HKCU:\Software\Frost\Frost').GetValue('') 'frost.exe'
}
function Open-Source($source, $kind) {
    if ($Binary) {
        $launch = [Diagnostics.ProcessStartInfo]::new($exe)
        $launch.ArgumentList.Add($source)
        return [Diagnostics.Process]::Start($launch)
    }
    return Get-Process -Id ([Shell]::Open($source, "Frost.$kind")) -ErrorAction Ignore
}
$env:FROST_PROFILE_DIR = (New-Item -ItemType Directory (Join-Path ([IO.Path]::GetTempPath()) "I14 пробел $(New-Guid)")).FullName
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--force-renderer-accessibility'
$start = [Diagnostics.ProcessStartInfo]::new((Get-Command -CommandType Application $Node | Select-Object -First 1).Source)
$start.WorkingDirectory = (Get-Location).Path
$start.RedirectStandardOutput = $true
$start.RedirectStandardInput = $true
$start.RedirectStandardError = $true
$start.CreateNoWindow = $true
$start.ArgumentList.Add('--input-type=module')
$start.ArgumentList.Add('-e')
$start.ArgumentList.Add(@'
import { startSwarm } from './tests/integration/swarm.mjs'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const file = await startSwarm(), link = await startSwarm({pieceCount:3})
const path = join(process.env.FROST_PROFILE_DIR, 'тест файл.torrent')
writeFileSync(path, file.torrent)
process.stdin.on('data', () => {
  const { announces, connections, handshakes, metadata } = link.counters
  console.log(JSON.stringify({ announces, connections, handshakes, metadata }))
})
console.log(JSON.stringify({Torrent:[path,file.name], Magnet:[link.magnet,link.name]}))
'@)
$start.StandardOutputEncoding = [Text.Encoding]::UTF8
$seed = [Diagnostics.Process]::Start($start)
try {
    $line = $seed.StandardOutput.ReadLineAsync()
    if (!$line.Wait(15000)) { throw 'The association test fixture did not start within 15 seconds.' }
    if (!$line.Result) {
        $detail = $seed.StandardError.ReadToEnd()
        throw "The association test fixture exited without metadata. $detail"
    }
    $fixtures = $line.Result | ConvertFrom-Json
    foreach ($first in 'Torrent','Magnet') {
        $second = if ($first -eq 'Torrent') { 'Magnet' } else { 'Torrent' }
        $app = Open-Source $fixtures.$first[0] $first
        if (!$app) { throw "Cold $first handler process unavailable." }
        # ShellExecuteEx can return before the image path becomes available.
        # Retry only an empty path, never a different executable.
        $pathClock = [Diagnostics.Stopwatch]::StartNew()
        while (!$app.HasExited -and !$app.Path -and $pathClock.ElapsedMilliseconds -lt 3000) {
            Start-Sleep -Milliseconds 50
            $app.Refresh()
        }
        if ($app.HasExited) { throw "Cold $first handler exited before verification." }
        if (!$app.Path) { throw "Cold $first handler path unavailable." }
        if ($app.Path -ne $exe) { throw "Unexpected cold $first handler executable." }
        $cancel = Find-Preview $fixtures.$first[1] $first
        if (!(Test-Path "$env:FROST_PROFILE_DIR/state")) { throw 'Unexpected Frost profile' }
        "PASS cold $first PID $($app.Id)"
        $warm = Open-Source $fixtures.$second[0] $second
        if ($warm -and !$warm.WaitForExit(5000)) { throw 'Unexpected second process' }
        $cancel.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
        $null = Find-Preview $fixtures.$second[1] $second
        "PASS warm $second PID $($app.Id)"
        $app.Kill()
        $app.WaitForExit()
    }
} finally {
    foreach ($process in $app,$warm) {
        if ($process -and !$process.HasExited -and $process.Path -eq $exe) { $process.Kill() }
    }
    if (!$seed.HasExited) { $seed.Kill() }
}
