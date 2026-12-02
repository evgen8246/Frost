param(
  [Parameter(Mandatory)][string]$Binary,
  [Parameter(Mandatory)][string]$TauriDriver,
  [Parameter(Mandatory)][string]$Edge,
  [string]$Node = 'node',
  [string]$Directory = [IO.Path]::GetTempPath(),
  [string[]]$Cases = @('transfers', 'outage', 'capacity', 'full disk', 'UDP', 'DHT', 'PEX', 'appearance')
)

$PSNativeCommandUseErrorActionPreference = $false
$ErrorActionPreference = 'Stop'
$failed = @()
$scenarios = [ordered]@{
  transfers = 'window'
  outage = 'window'
  capacity = 'window'
  'full disk' = 'window'
  UDP = 'window'
  DHT = 'window'
  PEX = 'pex'
  appearance = 'appearance'
}
foreach ($scenario in $Cases) {
  $env:FROST_PROFILE_DIR = Join-Path $Directory "frost-$([guid]::NewGuid())"
  $env:FROST_OUTAGE_ONLY = [string][int]($scenario -eq 'outage')
  $env:FROST_CAPACITY_ONLY = [string][int]($scenario -eq 'capacity')
  $env:FROST_UDP_ONLY = [string][int]($scenario -eq 'UDP')
  $env:FROST_DHT_ONLY = [string][int]($scenario -eq 'DHT')
  Remove-Item Env:FROST_DISK_FULL_RESERVE -ErrorAction SilentlyContinue
  New-Item -ItemType Directory -Path $env:FROST_PROFILE_DIR | Out-Null
  $driver = $null
  $imagePath = $null
  try {
    Write-Host "Running Frost scenario: $scenario"
    if ($scenario -eq 'full disk') {
      $imagePath = Join-Path $env:FROST_PROFILE_DIR 'frost-test.vhd'
      $env:FROST_DISK_FULL_RESERVE = & (Join-Path $PSScriptRoot "full-volume.ps1") -ImagePath $imagePath
    }
    $driver = Start-Process $TauriDriver -ArgumentList "--native-driver `"$edge`"" -PassThru -NoNewWindow
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
      if ($driver.HasExited) { throw "tauri-driver exited with code $($driver.ExitCode)" }
      try {
        Invoke-RestMethod http://127.0.0.1:4444/status -TimeoutSec 1 | Out-Null
        $ready = $true
        break
      } catch {
        Start-Sleep -Milliseconds 500
      }
    }
    if (!$ready) { throw 'tauri-driver did not become available' }
    $script = Join-Path $PSScriptRoot "$($scenarios[$scenario]).smoke.mjs"
    $stdout = Join-Path $env:FROST_PROFILE_DIR 'smoke.stdout'
    $stderr = Join-Path $env:FROST_PROFILE_DIR 'smoke.stderr'
    $nodeArgs = '"{0}" "{1}" "{2}"' -f $script, $Binary, $env:FROST_PROFILE_DIR
    $testProcess = Start-Process $Node -ArgumentList $nodeArgs -PassThru -Wait -NoNewWindow `
      -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    $output = @(Get-Content -LiteralPath $stdout, $stderr -Encoding UTF8)
    $output | ForEach-Object { Write-Host $_ }
    if ($testProcess.ExitCode -ne 0) {
      throw ($output -join "`n")
    }
    Write-Host ('::notice title=Frost {0}::Scenario passed' -f $scenario)
  } catch {
    $failed += $scenario
    $detail = "$_".Replace('%', '%25').Replace("`r", '%0D').Replace("`n", '%0A')
    Write-Host ('::error title=Frost {0}::{1}' -f $scenario, $detail)
  } finally {
    if ($driver -and !$driver.HasExited) {
      taskkill.exe /PID $driver.Id /T /F
      if (!$driver.WaitForExit(10000)) { throw 'The WebDriver process did not stop during cleanup.' }
    }
    if ($imagePath -and (Test-Path -LiteralPath $imagePath)) {
      $image = Get-DiskImage -ImagePath $imagePath
      if ($image.Attached) { Dismount-DiskImage -ImagePath $imagePath | Out-Null }
      Remove-Item -LiteralPath $imagePath
    }
  }
}
if ($failed.Count) { throw "Failed scenarios: $($failed -join ', ')" }
