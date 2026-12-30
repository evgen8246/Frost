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
$reportPattern = '^built=[0-9]+ setup=[0-9]+ library=[0-9]+ desktop=[0-9]+ commit=[0-9]+ webEntry=[0-9]+ webReady=[0-9]+$'
$launches = @()
$resources = $null
$missed = @()

for ($sample = 1; $sample -le 5; $sample++) {
  $env:FROST_PROFILE_DIR = (New-Item -ItemType Directory -Path (
    Join-Path ([IO.Path]::GetTempPath()) "frost-resources-$([guid]::NewGuid())"
  )).FullName
  $requestedAt = [DateTime]::UtcNow
  $clock = [Diagnostics.Stopwatch]::StartNew()
  $process = Start-Process -FilePath $Binary -PassThru
  try {
    $startProcessMs = $clock.ElapsedMilliseconds
    $processCreationMs = try {
      [math]::Round(($process.StartTime.ToUniversalTime() - $requestedAt).TotalMilliseconds)
    } catch {
      'unavailable'
    }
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
      if ($line -match $reportPattern) {
        $timing = $line
        break
      }
      if (!$ready -or $process.HasExited) { break }
      Start-Sleep -Milliseconds 25
    } while ($clock.ElapsedMilliseconds - $elapsed -lt 500)
    # Keep the first-launch breakdown and the five-sample summary in the
    # limited Actions annotations. Full per-run timings stay in the log.
    $prefix = if ($sample -eq 1) { '::notice title=Windows 11 launch 1::' } else { "Launch $sample " }
    Write-Host "${prefix}ms processCreation=$processCreationMs startProcess=$startProcessMs window=$windowMs ready=$ready total=$elapsed UIA=$uiaMs exited=$($process.HasExited) $timing"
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

# Separate control runs without forced accessibility or UI Automation.
# Neither run participates in Q01, which always uses five fresh profiles.
if (!$missed.Count) {
  Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -ErrorAction SilentlyContinue
  $env:FROST_PROFILE_DIR = (New-Item -ItemType Directory -Path (
    Join-Path ([IO.Path]::GetTempPath()) "frost-control-$([guid]::NewGuid())"
  )).FullName
  $report = Join-Path $env:FROST_PROFILE_DIR 'startup-ms.txt'
  foreach ($mode in 'fresh', 'restartAfterKill') {
    $process = Start-Process -FilePath $Binary -PassThru
    try {
      $clock = [Diagnostics.Stopwatch]::StartNew()
      do {
        Start-Sleep -Milliseconds 100
        $line = Get-Content -LiteralPath $report -First 1 -ErrorAction SilentlyContinue
      } while (-not ($line -match $reportPattern) -and !$process.HasExited -and $clock.Elapsed.TotalSeconds -lt 45)
      if (-not ($line -match $reportPattern)) {
        Write-Host "::warning title=Startup control $mode::Timing unavailable"
        break
      }
      Write-Host "::notice title=Startup control $mode::ms $line"
    } finally {
      if (!$process.HasExited) { $process.Kill() }
      if (!$process.WaitForExit(15000)) { throw 'Startup control did not stop.' }
      $process.Dispose()
    }
    if ($mode -eq 'fresh') {
      Move-Item -LiteralPath $report -Destination (Join-Path $env:FROST_PROFILE_DIR 'first-ms.txt')
    }
  }
}

if ($missed.Count) { throw "Q01 library unavailable in launches $($missed -join ', '). Ready samples in ms: $($launches -join ', ')" }
Write-Host ('::notice title=Windows 11 Q01 cold launch::Five empty profiles, milliseconds: ' + ($launches -join ', '))
$measurement = $resources | ConvertTo-Json -Compress
Write-Host "::notice title=Windows 11 Q02/Q03 idle resources::$measurement"
if (($launches | Measure-Object -Maximum).Maximum -gt 3000) { throw 'Q01 exceeded 3 seconds.' }
if ($resources.PeakPrivateWorkingSetBytes -gt 150000000) { throw 'Q02 exceeded 150 MB of private resident memory.' }
if ($resources.CpuPercent -gt 1) { throw 'Q03 exceeded 1 percent CPU.' }
