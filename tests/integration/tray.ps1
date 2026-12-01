param(
    [Parameter(Mandatory)][string]$Binary,
    [Parameter(Mandatory)][string]$Profile
)
$ErrorActionPreference = 'Stop'
$lockPath = Join-Path (Join-Path $Profile 'state') 'session.lock'
$app = Get-Process -Name ([IO.Path]::GetFileNameWithoutExtension($Binary)) -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -eq $Binary } |
    Sort-Object StartTime -Descending |
    Where-Object {
        $stream = $null
        try {
            $stream = [IO.File]::Open($lockPath, [IO.FileMode]::Open, [IO.FileAccess]::ReadWrite, [IO.FileShare]::ReadWrite)
            $stream.Lock(0, 1)
            $stream.Unlock(0, 1)
            $false
        } catch [IO.IOException] {
            $true
        } finally {
            if ($stream) { $stream.Dispose() }
        }
    } |
    Select-Object -First 1
if (!$app) { '{"running":false}'; return }
@{
    running = $true
    pid = $app.Id
} | ConvertTo-Json -Compress

