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
        if (!(Test-Path -LiteralPath $lockPath -PathType Leaf)) { return $false }
        $stream = $null
        try {
            # FileShare.None fails immediately while Frost holds the profile file open.
            $stream = [IO.File]::Open($lockPath, [IO.FileMode]::Open, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
            $false
        } catch [IO.FileNotFoundException] {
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
