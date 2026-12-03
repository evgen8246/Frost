param([switch]$AfterLogon)

$ErrorActionPreference = 'Stop'
$guest = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$passwordFile = Join-Path $guest 'qa-login-password'
if ($guest -ne 'C:\OEM' -or !(Test-Path -LiteralPath $passwordFile)) {
  throw 'The real logon scenario is restricted to the disposable Windows 11 guest.'
}

$share = '\\host.lan\Data'
$stateFile = Join-Path $guest 'logon-state.json'
$taskName = 'Frost QA Windows logon'
$winlogon = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon'
$values = @{
  AutoAdminLogon = '1'
  ForceAutoLogon = '1'
  DefaultDomainName = $env:COMPUTERNAME
  DefaultUserName = $env:USERNAME
  DefaultPassword = (Get-Content -LiteralPath $passwordFile -Raw).Trim()
  AutoLogonCount = 1
}
if ($AfterLogon) { Start-Transcript -Path (Join-Path $share 'windows11-logon.log') -Append | Out-Null }

function Set-FrostAutostart($mode) {
  $edge = (Get-Content -LiteralPath (Join-Path $guest 'edge-driver.path') -Raw).Trim()
  $node = Join-Path $guest 'node.exe'
  & $node (Join-Path $PSScriptRoot 'logon-setting.mjs') $installed $edge $mode
  if ($LASTEXITCODE -ne 0) { throw "Could not set Frost autostart to $mode." }
}

function Start-NextLogon($state, $phase) {
  $state.phase = $phase
  $state | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $stateFile -Encoding UTF8
  foreach ($name in $values.Keys) {
    $kind = if ($name -eq 'AutoLogonCount') { 'DWord' } else { 'String' }
    New-ItemProperty -Path $winlogon -Name $name -PropertyType $kind -Value $values[$name] -Force | Out-Null
  }
  shutdown.exe /l /f
  if ($LASTEXITCODE -ne 0) { throw 'Windows did not accept the QA sign-out request.' }
}

function Complete-LogonTest($state, [int]$status) {
  if ($state) {
    foreach ($name in $values.Keys) {
      $previous = $state.original[$name]
      if ($null -eq $previous) {
        Remove-ItemProperty -Path $winlogon -Name $name -ErrorAction SilentlyContinue
      } else {
        New-ItemProperty -Path $winlogon -Name $name -PropertyType $previous.kind -Value $previous.value -Force | Out-Null
      }
    }
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $stateFile -ErrorAction SilentlyContinue
  }
  Remove-Item -LiteralPath $passwordFile -ErrorAction SilentlyContinue
  if ($AfterLogon) { Stop-Transcript | Out-Null }
  Set-Content -LiteralPath (Join-Path $share 'windows11-logon.result') -Value $status -Encoding ascii
}

$state = $null
try {
  $installed = Join-Path (Get-Item 'HKCU:\Software\Frost\Frost').GetValue('') 'frost.exe'
  if (!$AfterLogon) {
    $original = @{}
    $key = Get-Item $winlogon
    foreach ($name in $values.Keys) {
      if ($name -in $key.GetValueNames()) {
        $original[$name] = @{ kind = $key.GetValueKind($name).ToString(); value = $key.GetValue($name) }
      }
    }
    $state = @{ original = $original; phase = 0 }
    Set-FrostAutostart 'on'
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent().Name
    $arguments = '-NoProfile -ExecutionPolicy Bypass -File "{0}" -AfterLogon' -f $PSCommandPath
    $action = New-ScheduledTaskAction -Execute (Get-Process -Id $PID).Path -Argument $arguments
    $trigger = New-ScheduledTaskTrigger -AtLogOn -User $identity
    $principal = New-ScheduledTaskPrincipal -UserId $identity -LogonType Interactive -RunLevel Highest
    Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal | Out-Null
    Start-NextLogon $state 1
    return
  }

  $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json -AsHashtable
  if ($state.phase -eq 1) {
    $deadline = [DateTime]::UtcNow.AddSeconds(60)
    do {
      Start-Sleep -Milliseconds 500
      $started = Get-CimInstance Win32_Process -Filter "Name='frost.exe'" |
        Where-Object { $_.ExecutablePath -eq $installed -and $_.CommandLine -match '(?:^|\s)--background(?:\s|$)' } |
        Select-Object -First 1
    } while (!$started -and [DateTime]::UtcNow -lt $deadline)
    if (!$started) { throw 'Frost did not start in the background after Windows sign-in.' }
    $process = Get-Process -Id $started.ProcessId
    if ($process.MainWindowHandle -ne [IntPtr]::Zero) { throw 'Autostart displayed the Frost window.' }
    $process.Kill()
    if (!$process.WaitForExit(10000)) { throw 'The background QA process did not stop.' }
    Set-FrostAutostart 'off'
    Start-NextLogon $state 2
    return
  }

  if ($state.phase -ne 2) { throw 'Unexpected Windows sign-in stage.' }
  $deadline = [DateTime]::UtcNow.AddSeconds(30)
  do {
    Start-Sleep -Milliseconds 500
    if (Get-CimInstance Win32_Process -Filter "Name='frost.exe'" | Where-Object ExecutablePath -eq $installed) {
      throw 'Frost started after Windows sign-in with autostart disabled.'
    }
  } while ([DateTime]::UtcNow -lt $deadline)
  Write-Host '::notice title=Windows 11 M17::Frost started hidden after sign-in with autostart enabled and stayed closed after sign-in with it disabled.'
  Complete-LogonTest $state 0
} catch {
  Write-Host "::error title=Windows 11 M17::$($_.Exception.Message)"
  Complete-LogonTest $state 1
}
