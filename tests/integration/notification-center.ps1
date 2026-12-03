param([Parameter(Mandatory)][string]$TorrentName)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
Add-Type @'
using System.Runtime.InteropServices;
public static class FrostNotificationInput {
  [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, System.UIntPtr extra);
}
'@

$desktop = [Windows.Automation.AutomationElement]::RootElement
$name = [Windows.Automation.AutomationElement]::NameProperty
$torrent = [Windows.Automation.PropertyCondition]::new($name, $TorrentName)
$scope = [Windows.Automation.TreeScope]::Descendants

function Find-Notifications {
  $owners = @(Get-Process -Name ShellExperienceHost, ShellHost, explorer -ErrorAction SilentlyContinue).Id
  foreach ($window in $desktop.FindAll(
    [Windows.Automation.TreeScope]::Children, [Windows.Automation.Condition]::TrueCondition
  )) {
    try {
      if ($window.Current.IsOffscreen -or $window.Current.ProcessId -notin $owners) { continue }
      foreach ($item in $window.FindAll($scope, $torrent)) {
        if (!$item.Current.IsOffscreen) { $item }
      }
    } catch [Windows.Automation.ElementNotAvailableException] {
      continue
    }
  }
}

function Toggle-NotificationCenter {
  [FrostNotificationInput]::keybd_event(91, 0, 0, [UIntPtr]::Zero)
  [FrostNotificationInput]::keybd_event(78, 0, 0, [UIntPtr]::Zero)
  [FrostNotificationInput]::keybd_event(78, 0, 2, [UIntPtr]::Zero)
  [FrostNotificationInput]::keybd_event(91, 0, 2, [UIntPtr]::Zero)
}

$started = @(Find-Notifications)
if (!$started.Count) {
  Toggle-NotificationCenter
  try {
    for ($attempt = 0; !$started.Count -and $attempt -lt 30; $attempt++) {
      Start-Sleep -Milliseconds 200
      $started = @(Find-Notifications)
    }
  } finally {
    Toggle-NotificationCenter
  }
}
if ($started.Count -ne 1) {
  throw "Windows showed $($started.Count) visible notifications for $TorrentName; expected one."
}
Write-Output "Windows showed one completion notification for $TorrentName."
