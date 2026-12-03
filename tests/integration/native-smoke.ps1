param(
  [Parameter(Mandatory)][string]$Binary,
  [string]$TauriDriver = 'tauri-driver',
  [Parameter(Mandatory)][string]$Edge,
  [string]$Node = 'node',
  [string]$Aria2,
  [string]$Directory = [IO.Path]::GetTempPath(),
  [switch]$UseNativeTray,
  [switch]$UseEdgeDirect,
  [string[]]$Cases = @(
    'recovery', 'torrent actions', 'queue and statistics', 'tray', 'outage', 'capacity', 'full disk',
    'HTTPS', 'UDP', 'DHT', 'PEX', 'appearance'
  )
)

$PSNativeCommandUseErrorActionPreference = $false
$ErrorActionPreference = 'Stop'
$failed = @()
$passed = @()
$env:FROST_REAL_TRAY = [string][int][bool]$UseNativeTray
$env:FROST_TRAY_PWSH = (Get-Process -Id $PID).Path
$env:FROST_EDGE_DIRECT = [string][int][bool]$UseEdgeDirect
$driverBinary = $TauriDriver
$driverArguments = "--native-driver `"$edge`""
if ($UseEdgeDirect) {
  $driverBinary = $Edge
  $driverArguments = '--port=4444 --host=127.0.0.1'
  $env:TAURI_WEBVIEW_AUTOMATION = 'true'
  $env:TAURI_AUTOMATION = 'true'
}
$scenarios = [ordered]@{
  recovery = 'window'
  'torrent actions' = 'window'
  'queue and statistics' = 'window'
  tray = 'window'
  outage = 'window'
  capacity = 'window'
  'full disk' = 'window'
  HTTPS = 'window'
  UDP = 'window'
  DHT = 'window'
  MSE = 'window'
  PEX = 'pex'
  appearance = 'appearance'
}
foreach ($scenario in $Cases) {
  if ($scenario -eq 'MSE') {
    if (!$Aria2) { throw 'The MSE scenario requires -Aria2 with the path to aria2c.exe.' }
    $env:FROST_QA_ARIA2 = (Resolve-Path -LiteralPath $Aria2).Path
  }
  $env:FROST_MSE_ONLY = [string][int]($scenario -eq 'MSE')
  $env:FROST_PROFILE_DIR = Join-Path $Directory "frost-$([guid]::NewGuid())"
  $env:FROST_RECOVERY_ONLY = [string][int]($scenario -eq 'recovery')
  $env:FROST_ACTIONS_ONLY = [string][int]($scenario -eq 'torrent actions')
  $env:FROST_I11_ONLY = [string][int]($scenario -eq 'queue and statistics')
  $env:FROST_I08_ONLY = [string][int]($scenario -eq 'tray')
  $env:FROST_OUTAGE_ONLY = [string][int]($scenario -eq 'outage')
  $env:FROST_CAPACITY_ONLY = [string][int]($scenario -eq 'capacity')
  $env:FROST_UDP_ONLY = [string][int]($scenario -eq 'UDP')
  $env:FROST_DHT_ONLY = [string][int]($scenario -eq 'DHT')
  Remove-Item Env:FROST_DISK_FULL_RESERVE -ErrorAction SilentlyContinue
  New-Item -ItemType Directory -Path $env:FROST_PROFILE_DIR | Out-Null
  $driver = $null
  $imagePath = $null
  $certificate = $null
  try {
    Write-Host "Running Frost scenario: $scenario"
    if ($scenario -eq 'full disk') {
      $imagePath = Join-Path $env:FROST_PROFILE_DIR 'frost-test.vhd'
      $env:FROST_DISK_FULL_RESERVE = & (Join-Path $PSScriptRoot "full-volume.ps1") -ImagePath $imagePath
    }
    if ($scenario -eq 'HTTPS') {
      $certificate = New-SelfSignedCertificate -Type Custom -Subject 'CN=Frost QA loopback' `
        -CertStoreLocation Cert:\CurrentUser\My -KeyExportPolicy Exportable `
        -KeyUsage DigitalSignature, KeyEncipherment -NotAfter (Get-Date).AddDays(1) `
        -TextExtension @('2.5.29.19={critical}{text}ca=TRUE', '2.5.29.17={text}IPAddress=127.0.0.1',
          '2.5.29.37={text}1.3.6.1.5.5.7.3.1')
      $public = Join-Path $env:FROST_PROFILE_DIR 'tracker.cer'
      $env:FROST_QA_TLS_PFX = Join-Path $env:FROST_PROFILE_DIR 'tracker.pfx'
      $env:FROST_QA_TLS_PASSWORD = [guid]::NewGuid().ToString('N')
      $password = ConvertTo-SecureString $env:FROST_QA_TLS_PASSWORD -AsPlainText -Force
      Export-Certificate -Cert $certificate -FilePath $public | Out-Null
      Import-Certificate -FilePath $public -CertStoreLocation Cert:\CurrentUser\Root | Out-Null
      if (!(Test-Path "Cert:\CurrentUser\Root\$($certificate.Thumbprint)")) {
        throw 'Could not trust the loopback tracker certificate.'
      }
      Export-PfxCertificate -Cert $certificate -FilePath $env:FROST_QA_TLS_PFX -Password $password `
        -CryptoAlgorithmOption AES256_SHA256 | Out-Null
    }
    $driverStdout = Join-Path $env:FROST_PROFILE_DIR 'webdriver.stdout'
    $driverStderr = Join-Path $env:FROST_PROFILE_DIR 'webdriver.stderr'
    $driver = Start-Process $driverBinary -ArgumentList $driverArguments -PassThru -NoNewWindow `
      -RedirectStandardOutput $driverStdout -RedirectStandardError $driverStderr
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
      if ($driver.HasExited) {
        $driver.WaitForExit()
        $detail = Get-Content -LiteralPath $driverStderr, $driverStdout -Raw -Encoding UTF8
        throw "WebDriver exited with code $($driver.ExitCode). $detail"
      }
      try {
        Invoke-RestMethod http://127.0.0.1:4444/status -TimeoutSec 1 | Out-Null
        $ready = $true
        break
      } catch {
        Start-Sleep -Milliseconds 500
      }
    }
    if (!$ready) {
      $detail = Get-Content -LiteralPath $driverStderr -Raw -Encoding UTF8
      throw "WebDriver did not become available. $detail"
    }
    $script = Join-Path $PSScriptRoot "$($scenarios[$scenario]).smoke.mjs"
    $stdout = Join-Path $env:FROST_PROFILE_DIR 'smoke.stdout'
    $stderr = Join-Path $env:FROST_PROFILE_DIR 'smoke.stderr'
    $nodeArgs = '"{0}" "{1}" "{2}"' -f $script, $Binary, $env:FROST_PROFILE_DIR
    $testProcess = Start-Process $Node -ArgumentList $nodeArgs -PassThru -NoNewWindow `
      -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    if (!$testProcess.WaitForExit(240000)) {
      taskkill.exe /PID $testProcess.Id /T /F | Out-Null
      $null = $testProcess.WaitForExit(10000)
      $output = @(
        foreach ($logPath in @($stdout, $stderr)) {
          if (Test-Path -LiteralPath $logPath) {
            Get-Content -LiteralPath $logPath -Encoding UTF8 -Tail 60
          }
        }
      )
      throw "The $scenario smoke test did not finish within four minutes.$([Environment]::NewLine)Recent output:$([Environment]::NewLine)$($output -join [Environment]::NewLine)"
    }
    $output = @(Get-Content -LiteralPath $stdout, $stderr -Encoding UTF8)
    $output | ForEach-Object { Write-Host $_ }
    if ($testProcess.ExitCode -ne 0) {
      throw ($output -join "`n")
    }
    $passed += $scenario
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
    if ($certificate) {
      $userCertificate = "Cert:\CurrentUser\My\$($certificate.Thumbprint)"
      if (Test-Path -LiteralPath $userCertificate) {
        Remove-Item -LiteralPath $userCertificate -Confirm:$false
      }
      if (Get-ChildItem Cert:\CurrentUser\Root | Where-Object Thumbprint -eq $certificate.Thumbprint) {
        certutil.exe -user -delstore Root $certificate.Thumbprint | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Could not remove the loopback tracker from the user root store.' }
      }
      Remove-Item -LiteralPath $env:FROST_QA_TLS_PFX -ErrorAction SilentlyContinue
      Remove-Item Env:FROST_QA_TLS_PFX, Env:FROST_QA_TLS_PASSWORD -ErrorAction SilentlyContinue
    }
  }
}
if ($passed.Count) { Write-Host "::notice title=Frost passed scenarios::$($passed -join ', ')" }
if ($failed.Count) { throw "Failed scenarios: $($failed -join ', ')" }
