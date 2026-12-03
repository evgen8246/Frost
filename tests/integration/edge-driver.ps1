param([Parameter(Mandatory)][string]$Directory)

$ErrorActionPreference = 'Stop'
try {
  $runtimePath = Join-Path ${env:ProgramFiles(x86)} 'Microsoft/EdgeWebView/Application'
  $runtime = Get-ChildItem -LiteralPath $runtimePath -Directory |
    Where-Object { $_.Name -match '^\d+\.\d+\.\d+\.\d+$' -and (Test-Path (Join-Path $_.FullName 'msedgewebview2.exe')) } |
    Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
  if (!$runtime) { throw 'The installed WebView2 Runtime version could not be found.' }
  $version = [version]$runtime.Name
  $edge = if ($env:EDGEWEBDRIVER) { Join-Path $env:EDGEWEBDRIVER 'msedgedriver.exe' }
  $driverVersion = if ($edge -and (Test-Path -LiteralPath $edge)) {
    [version](Get-Item -LiteralPath $edge).VersionInfo.ProductVersion
  }
  if (!$driverVersion -or $version.ToString(3) -ne $driverVersion.ToString(3)) {
    $zip = Join-Path $Directory 'frost-edgedriver.zip'
    $destination = Join-Path $Directory 'frost-edgedriver'
    Invoke-WebRequest -UseBasicParsing "https://msedgedriver.microsoft.com/$version/edgedriver_win64.zip" -OutFile $zip
    Expand-Archive -LiteralPath $zip -DestinationPath $destination
    $edge = Join-Path $destination 'msedgedriver.exe'
    $driverVersion = [version](Get-Item -LiteralPath $edge).VersionInfo.ProductVersion
  }
  if ($version.ToString(3) -ne $driverVersion.ToString(3)) {
    throw "WebView2 $version is incompatible with Edge WebDriver $driverVersion."
  }
  Write-Host "WebView2 $version; Edge WebDriver $driverVersion"
  $edge
} catch {
  Write-Host "::error title=WebView2 driver setup failed::$($_.Exception.Message)"
  throw
}
