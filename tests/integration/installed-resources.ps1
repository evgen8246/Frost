param([Parameter(Mandatory)][string]$Binary)

$ErrorActionPreference = 'Stop'
trap {
    $detail = $_.Exception.Message.Replace('%', '%25').Replace("`r", '%0D').Replace("`n", '%0A')
    Write-Host "::error title=Installed probe $($MyInvocation.MyCommand.Name)::$detail"
    break
}
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--force-renderer-accessibility'
$label = [Windows.Automation.PropertyCondition]::new(
  [Windows.Automation.AutomationElement]::NameProperty, 'Общая статистика'
)
$env:FROST_STARTUP_TIMING = '1'
$launches = @()
$resources = $null
$missed = @()

for ($sample = 1; $sample -le 5; $sample++) {
  $env:FROST_PROFILE_DIR = (New-Item -ItemType Directory -Path (
    Join-Path ([IO.Path]::GetTempPath()) "frost-resources-$([guid]::NewGuid())"
  )).FullName
  $clock = [Diagnostics.Stopwatch]::StartNew()
  $process = Start-Process -FilePath $Binary -PassThru
  try {
    $ready = $false
    $windowMs = $null
    $uiaMs = 0L
    while ($clock.Elapsed.TotalSeconds -lt 60 -and !$process.HasExited) {
      $process.Refresh()
      $handle = $process.MainWindowHandle
      if ($handle -ne [IntPtr]::Zero) {
        if ($null -eq $windowMs) { $windowMs = $clock.ElapsedMilliseconds }
        $probeStart = $clock.ElapsedMilliseconds
        $window = [Windows.Automation.AutomationElement]::FromHandle($handle)
        $found = $window.FindFirst([Windows.Automation.TreeScope]::Descendants, $label)
        $uiaMs += $clock.ElapsedMilliseconds - $probeStart
        if ($found) {
          $ready = $true
          break
        }
      }
      Start-Sleep -Milliseconds 50
    }
    $elapsed = $clock.ElapsedMilliseconds
    # Freeze Q01 before reading diagnostics. The web clock starts at navigation,
    # the Rust clock at main(), and the external stopwatch before Start-Process.
    $report = Join-Path $env:FROST_PROFILE_DIR 'startup-ms.txt'
    $timing = 'unavailable'
    # UI Automation can observe the DOM before the React effect reports it.
    do {
      $line = Get-Content -LiteralPath $report -First 1 -ErrorAction SilentlyContinue
      if ($line -match '^setup=[0-9]+ library=[0-9]+ desktop=[0-9]+ commit=[0-9]+ webEntry=[0-9]+ webReady=[0-9]+$') {
        $timing = $line
        break
      }
      if (!$ready -or $process.HasExited) { break }
      Start-Sleep -Milliseconds 25
    } while ($clock.ElapsedMilliseconds - $elapsed -lt 500)
    Write-Host "::notice title=Windows 11 launch $sample::ms window=$windowMs ready=$ready total=$elapsed UIA=$uiaMs exited=$($process.HasExited) $timing"
    if (!$ready) {
      $missed += $sample
      continue
    }
    $launches += $elapsed
    if ($sample -eq 5) {
      Start-Sleep -Seconds 30
      $resources = & (Join-Path $PSScriptRoot 'idle-resources.ps1') -FrostProcessId $process.Id |
        ConvertFrom-Json
    }
  } finally {
    if (!$process.HasExited) { $process.Kill() }
    if (!$process.WaitForExit(15000)) { throw "Frost process from launch $sample did not stop." }
    $process.Dispose()
  }
}

if ($missed.Count) { throw "Q01 library unavailable in launches $($missed -join ', '). Ready samples in ms: $($launches -join ', ')" }
Write-Host ('::notice title=Windows 11 Q01 cold launch::Five empty profiles, milliseconds: ' + ($launches -join ', '))
$measurement = $resources | ConvertTo-Json -Compress
Write-Host "::notice title=Windows 11 Q02/Q03 idle resources::$measurement"
if (($launches | Measure-Object -Maximum).Maximum -gt 3000) { throw 'Q01 exceeded 3 seconds.' }
if ($resources.PeakPrivateWorkingSetBytes -gt 150000000) { throw 'Q02 exceeded 150 MB of private resident memory.' }
if ($resources.CpuPercent -gt 1) { throw 'Q03 exceeded 1 percent CPU.' }
