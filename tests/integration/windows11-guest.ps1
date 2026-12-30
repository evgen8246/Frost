param([switch]$IncludeCapacity)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
# Keep the diagnostic binary outside the working directory used by shell handlers.
$diagnostic = Join-Path $PSScriptRoot 'diagnostic\frost.exe'
Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS, Env:WEBVIEW2_USER_DATA_FOLDER, Env:FROST_PROFILE_DIR -ErrorAction SilentlyContinue
# The OEM installer can pass system temp paths to the interactive session.
# Use the account's own writable temp root for both EdgeDriver and WebView2.
$localTemp = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Temp'
$env:TEMP = $env:TMP = [IO.Directory]::CreateDirectory($localTemp).FullName
$env:RUNNER_TEMP = [IO.Path]::GetTempPath()
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$version = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'
Write-Host "::notice title=Windows 11 environment::Windows $($version.EditionID) $($version.DisplayVersion), build $($version.CurrentBuild).$($version.UBR), $env:PROCESSOR_ARCHITECTURE"
if ([int]$version.CurrentBuild -lt 22000 -or $env:PROCESSOR_ARCHITECTURE -ne 'AMD64') {
  throw 'The guest must run Windows 11 x64.'
}

$installer = Join-Path $PSScriptRoot 'Frost-setup.exe'
$sha = (Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash
$size = (Get-Item -LiteralPath $installer).Length
Write-Host "::notice title=Windows 11 NSIS candidate::SHA-256 $sha, $size bytes"
if ($size -gt 30000000) { throw 'Q04 exceeded 30 MB.' }
$previous = Join-Path $PSScriptRoot 'Frost-previous-setup.exe'
$verifyUpgrade = Test-Path -LiteralPath $previous
$firstInstaller = if ($verifyUpgrade) { $previous } else { $installer }
$setup = Start-Process $firstInstaller -ArgumentList '/S' -PassThru -Wait
if ($setup.ExitCode -ne 0) { throw "Frost NSIS installation exited with $($setup.ExitCode)." }
$installed = Join-Path (Get-Item 'HKCU:\Software\Frost\Frost').GetValue('') 'frost.exe'
# The Windows image ships a snapshot of Evergreen. Refresh it before pairing
# EdgeDriver, so the acceptance run uses the currently serviced runtime.
$bootstrapper = Join-Path $env:TEMP "frost-webview2-$PID.exe"
try {
  Invoke-WebRequest -Uri 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $bootstrapper -TimeoutSec 90
  $runtimeSetup = Start-Process $bootstrapper -ArgumentList '/silent', '/install' -PassThru
  if (!$runtimeSetup.WaitForExit(180000)) { throw 'WebView2 Evergreen setup timed out.' }
  if ($runtimeSetup.ExitCode -ne 0) { throw "WebView2 Evergreen setup exited with $($runtimeSetup.ExitCode)." }
} finally {
  Remove-Item -LiteralPath $bootstrapper -ErrorAction SilentlyContinue
}
$edge = & .\tests\integration\edge-driver.ps1 -Directory $env:RUNNER_TEMP
$node = Join-Path $PSScriptRoot 'node.exe'
if ($verifyUpgrade) {
  if ((Get-Item -LiteralPath $installed).VersionInfo.ProductVersion -ne '1.0.0') {
    throw 'The upgrade test must start with Frost 1.0.0.'
  }
  $env:FROST_QA_UPGRADE_INSTALLER = $installer
  $env:FROST_QA_UPGRADE_PWSH = (Get-Process -Id $PID).Path
  try {
    & .\tests\integration\native-smoke.ps1 -Binary $installed -Edge $edge -Node $node -UseNativeTray -UseEdgeDirect -UseGuestDriver -Cases 'recovery'
  } finally {
    Remove-Item Env:FROST_QA_UPGRADE_INSTALLER, Env:FROST_QA_UPGRADE_PWSH
  }
}

$failed = @()
$associationsPassed = $false
# UI Automation must not change the browser arguments inherited by EdgeDriver.
# Launch each probe in a separate PowerShell process, including its profile and UIA types.
function Invoke-InstalledProbe([string]$Name, [string[]]$ProbeArgs) {
  $scriptFile = Join-Path $PSScriptRoot "tests/integration/$Name.ps1"
  & (Join-Path $PSHOME 'pwsh.exe') -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $scriptFile @ProbeArgs
  if ($LASTEXITCODE -ne 0) { throw "$Name exited with $LASTEXITCODE" }
}

try {
  Invoke-InstalledProbe 'installed-resources' @('-Binary', $installed)
} catch {
  $failed += 'installed resources'
  Write-Host "::error title=Windows 11 installed resources::$($_.Exception.Message)"
}
try {
  Invoke-InstalledProbe 'associations.smoke' @('-Node', $node)
  $associationsPassed = $true
} catch {
  $failed += 'installed associations'
  Write-Host "::error title=Windows 11 installed associations::$($_.Exception.Message)"
}

# Run Q09 before the main driver suite can leave a running client.
$standardDriver = 'not completed'
$q09Passed = $false
try {
  $standardDriver = & .\tests\integration\installed-standard-user.ps1 -Installer $installer -Edge $edge
  $q09Passed = $true
} catch {
  $failed += 'standard-user setup and removal'
  Write-Host "::error title=Windows 11 Q09::$($_.Exception.Message)"
}

Set-Content -LiteralPath (Join-Path $PSScriptRoot 'edge-driver.path') -Value $edge -Encoding UTF8
try {
  & .\tests\integration\native-smoke.ps1 -Binary $diagnostic `
    -Edge $edge -Node $node -UseEdgeDirect -UseGuestDriver -Cases @('queue and statistics')
} catch {
  $failed += 'diagnostic WebView2 scenarios'
  Write-Host "::error title=Windows 11 diagnostic scenarios::$($_.Exception.Message)"
}

try {
  $cases = @('recovery', 'torrent actions', 'tray', 'outage', 'full disk', 'HTTPS', 'UDP', 'DHT', 'PEX', 'appearance')
  if ($IncludeCapacity) { $cases += 'capacity' }
  & .\tests\integration\native-smoke.ps1 -Binary $installed -Edge $edge -Node $node -UseNativeTray -UseEdgeDirect -UseGuestDriver -StopOnMissingPort `
    -Cases $cases
} catch {
  $failed += 'installed WebView2 scenarios'
  Write-Host "::error title=Windows 11 installed scenarios::$($_.Exception.Message)"
}

# Compare isolated sessions under the two accounts on the same VM.
if ($failed -contains 'installed WebView2 scenarios' -and $PSScriptRoot -eq 'C:\OEM' -and
    (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'qa-login-password'))) {
  $controlProfile = (New-Item -ItemType Directory -Path (Join-Path $env:RUNNER_TEMP "frost-control-$([guid]::NewGuid())")).FullName
  & $node .\tests\integration\logon-setting.mjs $installed $edge probe $controlProfile
  Write-Host "::warning title=Guest EdgeDriver comparison::Q09 passed=$q09Passed, standard user exit=$standardDriver, guest owner exit=$LASTEXITCODE"
}

$env:FROST_EDGE_DIRECT = '1'
$env:FROST_EDGE_DRIVER = $edge
$env:FROST_CHECK_NATIVE_TOAST = '1'
& $node .\tests\integration\startup_notifications.smoke.mjs $diagnostic
if ($LASTEXITCODE -ne 0) {
  $failed += 'background startup and notifications'
  Write-Host "::error title=Windows 11 background startup and notifications::Node exited with $LASTEXITCODE"
}
Write-Host "::notice title=Windows 11 guest summary::Q09 passed=$q09Passed. Cold and warm torrent and magnet passed=$associationsPassed. Failed groups=$($failed -join ', ')"
if ($failed.Count) { throw "Windows 11 scenarios failed: $($failed -join ', ')" }
