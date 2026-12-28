param(
  [Parameter(Mandatory)][string]$Binary,
  [string]$TauriDriver = 'tauri-driver',
  [Parameter(Mandatory)][string]$Edge,
  [string]$Node = 'node',
  [string]$Aria2,
  [string]$Directory = [IO.Path]::GetTempPath(),
  [switch]$UseNativeTray,
  [switch]$UseEdgeDirect,
  [switch]$StopOnMissingPort,
  [switch]$UseGuestDriver,
  [switch]$UseMachineTrustStore,
  [string[]]$Cases = @(
    'recovery', 'torrent actions', 'queue and statistics', 'tray', 'outage', 'capacity', 'full disk',
    'HTTPS', 'UDP', 'DHT', 'PEX', 'appearance'
  )
)

$PSNativeCommandUseErrorActionPreference = $false
$ErrorActionPreference = 'Stop'
$readinessTimeout = if ((Get-Command Invoke-RestMethod).Parameters.ContainsKey('OperationTimeoutSeconds')) {
  @{ ConnectionTimeoutSeconds = 1; OperationTimeoutSeconds = 1 }
} else {
  @{ TimeoutSec = 1; UseBasicParsing = $true }
}
$trustScope = if ($UseMachineTrustStore) { 'LocalMachine' } else { 'CurrentUser' }
$trustStore = "Cert:\${trustScope}\Root"
$failed = @()
$passed = @()
$portFailures = 0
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
  magnet = 'window'
  'IPC selection dialog' = 'window'
  'queue and statistics' = 'window'
  latency = 'window'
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
  $env:FROST_MAGNET_ONLY = [string][int]($scenario -eq 'magnet')
  $env:FROST_ACTIONS_ONLY = [string][int]($scenario -eq 'torrent actions')
  $env:FROST_IPC_SELECTION_ONLY = [string][int]($scenario -eq 'IPC selection dialog')
  $env:FROST_I11_ONLY = [string][int]($scenario -eq 'queue and statistics')
  $env:FROST_LATENCY_ONLY = [string][int]($scenario -eq 'latency')
  $env:FROST_I08_ONLY = [string][int]($scenario -eq 'tray')
  $env:FROST_OUTAGE_ONLY = [string][int]($scenario -eq 'outage')
  $env:FROST_CAPACITY_ONLY = [string][int]($scenario -eq 'capacity')
  $env:FROST_UDP_ONLY = [string][int]($scenario -eq 'UDP')
  $env:FROST_DHT_ONLY = [string][int]($scenario -eq 'DHT')
  Remove-Item Env:FROST_DISK_FULL_RESERVE -ErrorAction SilentlyContinue
  New-Item -ItemType Directory -Path $env:FROST_PROFILE_DIR | Out-Null
  $snapshot = ''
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
      Write-Host "Creating the HTTPS loopback certificate."
      $certificate = New-SelfSignedCertificate -Type Custom -Subject 'CN=Frost QA loopback' `
        -CertStoreLocation Cert:\CurrentUser\My -KeyExportPolicy Exportable `
        -KeyUsage DigitalSignature, KeyEncipherment -NotAfter (Get-Date).AddDays(1) `
        -TextExtension @('2.5.29.19={critical}{text}ca=TRUE', '2.5.29.17={text}IPAddress=127.0.0.1',
          '2.5.29.37={text}1.3.6.1.5.5.7.3.1')
      $public = Join-Path $env:FROST_PROFILE_DIR 'tracker.cer'
      Write-Host "HTTPS certificate created."
      $env:FROST_QA_TLS_PFX = Join-Path $env:FROST_PROFILE_DIR 'tracker.pfx'
      $env:FROST_QA_TLS_PASSWORD = [guid]::NewGuid().ToString('N')
      $password = ConvertTo-SecureString $env:FROST_QA_TLS_PASSWORD -AsPlainText -Force
      Write-Host "Exporting the HTTPS public certificate."
      Export-Certificate -Cert $certificate -FilePath $public | Out-Null
      Write-Host "Importing the HTTPS certificate into the $trustScope root store."
      Import-Certificate -FilePath $public -CertStoreLocation $trustStore | Out-Null
      Write-Host "HTTPS certificate import finished."
      if (!(Test-Path "$trustStore\$($certificate.Thumbprint)")) {
        throw 'Could not trust the loopback tracker certificate.'
      }
      Write-Host "Exporting the HTTPS certificate as a PFX."
      Export-PfxCertificate -Cert $certificate -FilePath $env:FROST_QA_TLS_PFX -Password $password `
        -CryptoAlgorithmOption AES256_SHA256 | Out-Null
      Write-Host "HTTPS PFX export finished."
    }
    $driverStdout = Join-Path $env:FROST_PROFILE_DIR 'webdriver.stdout'
    $driverStderr = Join-Path $env:FROST_PROFILE_DIR 'webdriver.stderr'
    Write-Host "Starting WebDriver."
    $launchOptions = @{}
    if ($UseGuestDriver) {
      $driverBinary = $Node
      $launcher = Join-Path $PSScriptRoot 'guest-driver.mjs'
      $driverArguments = '"{0}" "{1}" "{2}"' -f $launcher, $Edge, $env:FROST_PROFILE_DIR
    }
    if ($UseEdgeDirect) {
      $launchOptions.WorkingDirectory = $env:FROST_PROFILE_DIR
    }
    $driver = Start-Process $driverBinary @launchOptions -ArgumentList $driverArguments -PassThru -NoNewWindow `
      -RedirectStandardOutput $driverStdout -RedirectStandardError $driverStderr
    Write-Host ("WebDriver process started with PID {0}." -f $driver.Id)
    Write-Host "Waiting for WebDriver /status readiness."
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
      if ($driver.HasExited) {
        $driver.WaitForExit()
        $detail = Get-Content -LiteralPath $driverStderr, $driverStdout -Raw -Encoding UTF8
        throw "WebDriver exited with code $($driver.ExitCode). $detail"
      }
      try {
        Invoke-RestMethod http://127.0.0.1:4444/status @readinessTimeout | Out-Null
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
    Write-Host "WebDriver /status is ready."
    $script = Join-Path $PSScriptRoot "$($scenarios[$scenario]).smoke.mjs"
    $stdout = Join-Path $env:FROST_PROFILE_DIR 'smoke.stdout'
    $stderr = Join-Path $env:FROST_PROFILE_DIR 'smoke.stderr'
    $nodeArgs = '"{0}" "{1}" "{2}"' -f $script, $Binary, $env:FROST_PROFILE_DIR
    Write-Host ("Starting Node smoke process for {0}." -f $scenario)
    $testProcess = Start-Process $Node -ArgumentList $nodeArgs -PassThru -NoNewWindow `
      -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    # Open the process handle before the child can exit so Windows PowerShell 5.1 keeps ExitCode.
    $null = $testProcess.Handle
    Write-Host ("Started Node smoke process PID {0}; waiting up to 210 seconds." -f $testProcess.Id)
    $deadline = [Diagnostics.Stopwatch]::StartNew()
    if ($UseEdgeDirect -and !$testProcess.WaitForExit(15000)) {
      # Inspect the test process tree while EdgeDriver still owns the session.
      # Never print command lines, profile paths or debugging port numbers.
      try {
        $owner = $driver.Id
        if ($UseGuestDriver) {
          $owner = (Get-CimInstance Win32_Process -OperationTimeoutSec 3 -Filter "Name='msedgedriver.exe' AND ParentProcessId=$owner").ProcessId
        }
        $apps = @(Get-CimInstance Win32_Process -OperationTimeoutSec 3 -Filter "Name='frost.exe'" |
          Where-Object { $_.ExecutablePath -eq $Binary -and $_.ParentProcessId -eq $owner })
        $views = @(Get-CimInstance Win32_Process -OperationTimeoutSec 3 -Filter "Name='msedgewebview2.exe'" |
          Where-Object { $_.ParentProcessId -in $apps.ProcessId })
        $debug = @($views | Where-Object { $_.CommandLine -match '--remote-debugging-(port|pipe)' })
        $snapshot = "At 15s: Frost=$($apps.Count), WebView2=$($views.Count), debug transport=$($debug.Count). "
      } catch {
        $snapshot = 'Process snapshot unavailable. '
      }
    }
    if (!$testProcess.WaitForExit([Math]::Max(0, 210000 - [int]$deadline.ElapsedMilliseconds))) {
      Write-Host "Node smoke process exceeded 210 seconds; terminating its process tree."
      taskkill.exe /PID $testProcess.Id /T /F | Out-Null
      Write-Host "Node smoke process termination requested; collecting recent output."
      $null = $testProcess.WaitForExit(10000)
      $output = @(
        foreach ($logPath in @($stdout, $stderr)) {
          if (Test-Path -LiteralPath $logPath) {
            Get-Content -LiteralPath $logPath -Encoding UTF8 -Tail 60
          }
        }
      )
      throw "The $scenario smoke test did not finish within three and a half minutes.$([Environment]::NewLine)Recent output:$([Environment]::NewLine)$($output -join [Environment]::NewLine)"
    }
    $testProcess.WaitForExit()
    Write-Host ("Node smoke process exited with code {0}." -f $testProcess.ExitCode)
    $output = @(Get-Content -LiteralPath $stdout, $stderr -Encoding UTF8)
    $output | ForEach-Object { Write-Host $_ }
    if ($testProcess.ExitCode -ne 0) {
      throw ($output -join "`n")
    }
    $passed += $scenario
    $portFailures = 0
  } catch {
    $failed += $scenario
    $detail = "$snapshot$_".Replace('%', '%25').Replace("`r", '%0D').Replace("`n", '%0A')
    Write-Host ('::error title=Frost {0}::{1}' -f $scenario, $detail)
    if ($StopOnMissingPort -and $detail -match "POST /session: session not created: DevToolsActivePort file doesn't exist") {
      $portFailures++
    } else {
      $portFailures = 0
    }
    if ($portFailures -ge 2) {
      # Keep the suite red and leave time for independent installer and logon checks.
      $blocked = @($Cases | Select-Object -Skip ($passed.Count + $failed.Count))
      if ($blocked.Count) { $failed += "blocked by EdgeDriver ($($blocked -join ', '))" }
      break
    }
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
      if (Get-ChildItem $trustStore | Where-Object Thumbprint -eq $certificate.Thumbprint) {
        $storeArgs = if (!$UseMachineTrustStore) { @('-user') } else { @() }
        certutil.exe @storeArgs -delstore Root $certificate.Thumbprint | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Could not remove the loopback tracker from the $trustScope root store." }
      }
      Remove-Item -LiteralPath $env:FROST_QA_TLS_PFX -ErrorAction SilentlyContinue
      Remove-Item Env:FROST_QA_TLS_PFX, Env:FROST_QA_TLS_PASSWORD -ErrorAction SilentlyContinue
    }
  }
}
if ($passed.Count) { Write-Host "::notice title=Frost passed scenarios::$($passed -join ', ')" }
if ($failed.Count) { throw "Failed scenarios: $($failed -join ', ')" }
