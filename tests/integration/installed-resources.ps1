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
    while ($clock.Elapsed.TotalSeconds -lt 60 -and !$process.HasExited) {
      $process.Refresh()
      $handle = $process.MainWindowHandle
      if ($handle -ne [IntPtr]::Zero) {
        if ($null -eq $windowMs) { $windowMs = $clock.ElapsedMilliseconds }
        $window = [Windows.Automation.AutomationElement]::FromHandle($handle)
        if ($window.FindFirst([Windows.Automation.TreeScope]::Descendants, $label)) {
          $ready = $true
          break
        }
      }
      Start-Sleep -Milliseconds 50
    }
    $elapsed = $clock.ElapsedMilliseconds
    Write-Host "::notice title=Windows 11 launch $sample::Window ms=$windowMs, library ready=$ready, elapsed ms=$elapsed, exited=$($process.HasExited)"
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
