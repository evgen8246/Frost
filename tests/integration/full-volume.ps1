param([Parameter(Mandatory)][string]$ImagePath)

$ErrorActionPreference = 'Stop'
if (Test-Path -LiteralPath $ImagePath) {
    throw 'The capacity fixture requires a new VHD path.'
}
$script = "$ImagePath.diskpart"
try {
    Set-Content -LiteralPath $script -Value ('create vdisk file="{0}" maximum=64 type=expandable' -f $ImagePath) -Encoding ascii
    $result = diskpart.exe /s $script
    if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $ImagePath)) {
        throw "Could not create the 64 MiB test VHD: $($result -join ' ')"
    }
} finally {
    Remove-Item -ErrorAction SilentlyContinue -LiteralPath $script
}

$image = Mount-DiskImage -ImagePath $ImagePath -PassThru
$disk = $image | Get-Disk
if ($disk.PartitionStyle -ne 'RAW' -or $disk.IsBoot -or $disk.IsSystem -or
    $disk.Size -ne 64MB) {
    throw 'The newly attached disk is not the blank 64 MiB test VHD.'
}
$partition = Initialize-Disk -InputObject $disk -PartitionStyle MBR -PassThru |
    New-Partition -UseMaximumSize -AssignDriveLetter
$volume = Format-Volume -Partition $partition -FileSystem NTFS -NewFileSystemLabel 'FrostQA' -Confirm:$false
$reserve = "$($volume.DriveLetter):\frost-disk-full.reserve"
$stream = [IO.File]::Open($reserve, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
try {
    $stream.SetLength((Get-Volume -DriveLetter $volume.DriveLetter).SizeRemaining - 512KB)
    $stream.Flush($true)
} finally {
    $stream.Dispose()
}
$reserve
