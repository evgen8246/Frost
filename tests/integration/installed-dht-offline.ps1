param(
    [string]$Binary = (Join-Path $env:LOCALAPPDATA 'Frost\frost.exe'),
    [string]$Edge = 'E:\Frost-Build\edgedriver\msedgedriver.exe'
)

$ErrorActionPreference = 'Stop'
$run = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) "Frost-DHT-$(New-Guid)")
$log = Join-Path $run.FullName 'dht-offline.log'
$result = 'ERROR'
try {
    Set-Content -LiteralPath $log -Encoding utf8 -Value "Frost installed DHT test | $(Get-Date -Format o)"
    "Windows: $([Environment]::OSVersion.Version)" | Add-Content -LiteralPath $log
    $expectedHash = '6E986474FCF4DB03CA0E0DAC523895BDA2A7BB43B00FCCA335C2B5D4B639AEC2'
    $actualHash = (Get-FileHash -LiteralPath $Binary -Algorithm SHA256).Hash
    "Installed EXE SHA-256: $actualHash" | Add-Content -LiteralPath $log
    if ($actualHash -ne $expectedHash) {
        throw 'The installed binary does not match the Frost 1.0.0 acceptance candidate.'
    }
    $edgePath = (Resolve-Path -LiteralPath $Edge).Path
    $nodePath = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
    $result = 'FAIL'
    & (Join-Path $PSScriptRoot 'native-smoke.ps1') -Binary $Binary -Edge $edgePath -Node $nodePath -Directory $run.FullName -UseEdgeDirect -Cases DHT *>&1 | ForEach-Object { "$_" | Add-Content -LiteralPath $log -Encoding utf8 }
    if (!(Select-String -LiteralPath $log -SimpleMatch 'M09: trackerless magnet found its peer via DHT and payloads match.' -Quiet)) {
        throw 'The DHT test did not report a verified download.'
    }
    $result = 'PASS'
} catch {
    $_ | Out-String | Add-Content -LiteralPath $log -Encoding utf8
} finally {
    "RESULT=$result" | Add-Content -LiteralPath $log
    Write-Host "RESULT=$result"
    Write-Host "Log: $log"
}

if ($result -ne 'PASS') { exit 1 }
