param([Parameter(Mandatory)][string]$Installer)

$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:FROST_RUNNER_ENVIRONMENT -ne 'github-hosted' -or
    $env:FROST_PROFILE_DIR -or (Test-Path 'HKCU:\Software\Frost\Frost') -or
    (Get-Process frost -ErrorAction SilentlyContinue)) {
    throw 'This probe requires a clean GitHub-hosted Windows runner.'
}

Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--force-renderer-accessibility'
function Wait-FrostButton($process, $name, $seconds = 40) {
    $deadline = (Get-Date).AddSeconds($seconds)
    do {
        Start-Sleep -Milliseconds 300
        $process.Refresh()
        if ($process.HasExited) { throw "Frost exited before $name" }
        if ($process.MainWindowHandle -eq [IntPtr]::Zero) { continue }
        $root = [Windows.Automation.AutomationElement]::FromHandle($process.MainWindowHandle)
        $items = $root.FindAll([Windows.Automation.TreeScope]::Descendants, [Windows.Automation.Condition]::TrueCondition)
        foreach ($item in $items) {
            if ($item.Current.Name -eq $name -and $item.Current.IsEnabled -and
                $item.Current.ControlType -eq [Windows.Automation.ControlType]::Button) {
                return $item
            }
        }
    } while ((Get-Date) -lt $deadline)
    $errors = $items | ForEach-Object { $_.Current.Name } | Where-Object { $_ -like 'Не удалось*' }
    throw "Missing button $name. $errors"
}

$setup = Start-Process -FilePath (Resolve-Path $Installer) -ArgumentList '/S' -PassThru -Wait
if ($setup.ExitCode) { throw "Initial setup failed with $($setup.ExitCode)" }
$binary = Join-Path (Get-Item 'HKCU:\Software\Frost\Frost').GetValue('') 'frost.exe'
$before = (Get-Item $binary).VersionInfo.ProductVersion
if ($before -notmatch '^1\.1\.9(\.0)?$') { throw "Unexpected test version $before" }
$app = Start-Process -FilePath $binary -PassThru
foreach ($name in 'Настройки','Проверить обновления','Сохранить и перезапустить') {
    $button = Wait-FrostButton $app $name 120
    Write-Host "Invoking $name"
    $button.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
}
if (!$app.WaitForExit(60000)) { throw 'Old process did not exit' }
$deadline = (Get-Date).AddSeconds(90)
do {
    Start-Sleep -Milliseconds 500
    $next = Get-Process frost -ErrorAction SilentlyContinue |
        Where-Object { $_.Id -ne $app.Id -and $_.Path -eq $binary -and $_.MainWindowHandle -ne [IntPtr]::Zero } |
        Select-Object -First 1
} until ($next -or (Get-Date) -gt $deadline)
if (!$next) { throw 'Updated executable did not restart' }
$after = (Get-Item $binary).VersionInfo.ProductVersion
if ([version]$after -le [version]$before) { throw "Version did not advance to a newer release ($after)" }
$null = Wait-FrostButton $next 'Настройки'
Write-Host "PASS signed update $before to $after, PID $($app.Id) to $($next.Id)"
