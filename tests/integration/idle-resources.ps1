param(
    [Parameter(Mandatory)][int]$FrostProcessId,
    [ValidateRange(5, 600)][int]$Seconds = 30
)
$ErrorActionPreference = 'Stop'

function Measure-FrostTree {
    $root = Get-Process -Id $FrostProcessId
    if ($root.ProcessName -ne 'frost') { throw 'Expected the process ID of Frost.' }
    $processes = Get-CimInstance Win32_Process
    $tree = [Collections.Generic.HashSet[int]]::new()
    $queue = [Collections.Generic.Queue[int]]::new()
    $queue.Enqueue($FrostProcessId)
    while ($queue.Count) {
        $parent = $queue.Dequeue()
        if ($tree.Add($parent)) {
            foreach ($child in $processes.Where({ $_.ParentProcessId -eq $parent })) {
                $queue.Enqueue($child.ProcessId)
            }
        }
    }
    $sample = Get-Process -Id ([int[]]$tree) -ErrorAction SilentlyContinue
    $privateWorkingSets = @(Get-CimInstance Win32_PerfRawData_PerfProc_Process |
        Where-Object { $tree.Contains([int]$_.IDProcess) })
    $missingCounters = @($sample | Where-Object { $_.Id -notin $privateWorkingSets.IDProcess })
    if ($missingCounters.Count) {
        throw "Private working set counters unavailable for PIDs: $($missingCounters.Id -join ', ')"
    }
    $cpu = @{}
    foreach ($process in $sample) {
        $cpu["$($process.Id)/$($process.StartTime.Ticks)"] = $process.TotalProcessorTime.TotalSeconds
    }
    [pscustomobject]@{
        Cpu = $cpu
        WorkingSetBytes = ($sample | Measure-Object WorkingSet64 -Sum).Sum
        PrivateBytes = ($sample | Measure-Object PrivateMemorySize64 -Sum).Sum
        PrivateWorkingSetBytes = ($privateWorkingSets | Measure-Object WorkingSetPrivate -Sum).Sum
    }
}

$samples = [Collections.Generic.List[object]]::new()
$samples.Add((Measure-FrostTree))
$clock = [Diagnostics.Stopwatch]::StartNew()
while ($clock.Elapsed.TotalSeconds -lt $Seconds) {
    Start-Sleep -Seconds 1
    $samples.Add((Measure-FrostTree))
}
$clock.Stop()
$cpuSeconds = 0.0
for ($index = 1; $index -lt $samples.Count; $index++) {
    $before = $samples[$index - 1].Cpu
    foreach ($entry in $samples[$index].Cpu.GetEnumerator()) {
        $prior = if ($before.ContainsKey($entry.Key)) { $before[$entry.Key] } else { 0 }
        $cpuSeconds += [Math]::Max(0, $entry.Value - $prior)
    }
}
[pscustomobject]@{
    Seconds = [Math]::Round($clock.Elapsed.TotalSeconds, 2)
    Samples = $samples.Count
    LogicalProcessors = [Environment]::ProcessorCount
    CpuPercent = [Math]::Round(100 * $cpuSeconds / $clock.Elapsed.TotalSeconds / [Environment]::ProcessorCount, 2)
    PeakSummedWorkingSetMiB = [Math]::Round(($samples | Measure-Object WorkingSetBytes -Maximum).Maximum / 1MB, 2)
    PeakSummedPrivateMiB = [Math]::Round(($samples | Measure-Object PrivateBytes -Maximum).Maximum / 1MB, 2)
    PeakPrivateWorkingSetBytes = ($samples | Measure-Object PrivateWorkingSetBytes -Maximum).Maximum
} | ConvertTo-Json
