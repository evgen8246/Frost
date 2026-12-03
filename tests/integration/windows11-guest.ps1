$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$env:PATH = "$PSScriptRoot;$env:PATH"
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
$setup = Start-Process $installer -ArgumentList '/S' -PassThru -Wait
if ($setup.ExitCode -ne 0) { throw "Frost NSIS installation exited with $($setup.ExitCode)." }
$installed = Join-Path (Get-Item 'HKCU:\Software\Frost\Frost').GetValue('') 'frost.exe'
$failed = @()
try {
  & .\tests\integration\installed-resources.ps1 -Binary $installed
} catch {
  $failed += 'installed resources'
  Write-Host "::error title=Windows 11 installed resources::$($_.Exception.Message)"
}
try {
  & .\tests\integration\associations.smoke.ps1
  Write-Host '::notice title=Windows 11 installed associations::Scenario passed'
} catch {
  $failed += 'installed associations'
  Write-Host "::error title=Windows 11 installed associations::$($_.Exception.Message)"
}

$edge = & .\tests\integration\edge-driver.ps1 -Directory $env:RUNNER_TEMP
Set-Content -LiteralPath (Join-Path $PSScriptRoot 'edge-driver.path') -Value $edge -Encoding UTF8
$node = Join-Path $PSScriptRoot 'node.exe'
try {
  & .\tests\integration\native-smoke.ps1 -Binary $installed -Edge $edge -Node $node -UseNativeTray -UseEdgeDirect `
    -Cases @('recovery', 'torrent actions', 'tray', 'outage', 'capacity', 'full disk', 'HTTPS', 'UDP', 'DHT', 'PEX', 'appearance')
} catch {
  $failed += 'installed WebView2 scenarios'
  Write-Host "::error title=Windows 11 installed scenarios::$($_.Exception.Message)"
}
try {
  & .\tests\integration\native-smoke.ps1 -Binary (Join-Path $PSScriptRoot 'frost.exe') `
    -Edge $edge -Node $node -UseEdgeDirect -Cases @('queue and statistics')
} catch {
  $failed += 'diagnostic WebView2 scenarios'
  Write-Host "::error title=Windows 11 diagnostic scenarios::$($_.Exception.Message)"
}

$env:FROST_EDGE_DIRECT = '1'
$env:FROST_EDGE_DRIVER = $edge
$env:FROST_CHECK_NATIVE_TOAST = '1'
$background = Start-Process (Join-Path $PSScriptRoot 'node.exe') -ArgumentList @(
  '.\tests\integration\startup_notifications.smoke.mjs', (Join-Path $PSScriptRoot 'frost.exe')
) -PassThru -Wait -NoNewWindow
if ($background.ExitCode -ne 0) {
  $failed += 'background startup and notifications'
  Write-Host "::error title=Windows 11 background startup and notifications::Node exited with $($background.ExitCode)"
}
try {
  & .\tests\integration\installed-standard-user.ps1 -Installer $installer
} catch {
  $failed += 'standard-user setup and removal'
  Write-Host "::error title=Windows 11 Q09::$($_.Exception.Message)"
}
if ($failed.Count) { throw "Windows 11 scenarios failed: $($failed -join ', ')" }
