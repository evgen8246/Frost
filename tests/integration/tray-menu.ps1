param(
  [Parameter(Mandatory)][string]$Label,
  [switch]$InspectOnly
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
Add-Type @'
using System.Runtime.InteropServices;
public static class FrostTrayInput {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint x, uint y, uint data, System.UIntPtr extra);
  [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, System.UIntPtr extra);
}
'@

$desktop = [Windows.Automation.AutomationElement]::RootElement
$children = [Windows.Automation.TreeScope]::Children
$descendants = [Windows.Automation.TreeScope]::Descendants
$nameProperty = [Windows.Automation.AutomationElement]::NameProperty
$classProperty = [Windows.Automation.AutomationElement]::ClassNameProperty
$labelCondition = [Windows.Automation.PropertyCondition]::new($nameProperty, $Label)

function Find-Root($class) {
  $condition = [Windows.Automation.PropertyCondition]::new($classProperty, $class)
  $desktop.FindFirst($children, $condition)
}

function Click-Element($element, [switch]$Right) {
  $bounds = $element.Current.BoundingRectangle
  if ($bounds.IsEmpty -or $bounds.Width -le 0 -or $bounds.Height -le 0) {
    throw "Tray element has no visible bounds: $($element.Current.Name)"
  }
  $x = [int]($bounds.Left + $bounds.Width / 2)
  $y = [int]($bounds.Top + $bounds.Height / 2)
  if (![FrostTrayInput]::SetCursorPos($x, $y)) { throw 'Could not position the pointer.' }
  $down, $up = if ($Right) { 8, 16 } else { 2, 4 }
  [FrostTrayInput]::mouse_event($down, 0, 0, 0, [UIntPtr]::Zero)
  [FrostTrayInput]::mouse_event($up, 0, 0, 0, [UIntPtr]::Zero)
}

function Find-FrostIcon {
  foreach ($class in 'TopLevelWindowForOverflowXamlIsland', 'NotifyIconOverflowWindow', 'Shell_TrayWnd') {
    $root = Find-Root $class
    if (!$root) { continue }
    foreach ($item in $root.FindAll($descendants, [Windows.Automation.Condition]::TrueCondition)) {
      $isFrost = $item.Current.Name -match '^Frost(?: Frost)?\s+\u00B7' -or
        ($class -ne 'Shell_TrayWnd' -and $item.Current.Name -eq 'Frost')
      if ($isFrost -and !$item.Current.IsOffscreen) { return $item }
    }
  }
}

$icon = Find-FrostIcon
if (!$icon) {
  $taskbar = Find-Root 'Shell_TrayWnd'
  if (!$taskbar) { throw 'The Windows taskbar is unavailable.' }
  $automationId = [Windows.Automation.PropertyCondition]::new(
    [Windows.Automation.AutomationElement]::AutomationIdProperty, 'SystemTrayIcon')
  $buttonType = [Windows.Automation.PropertyCondition]::new(
    [Windows.Automation.AutomationElement]::ControlTypeProperty,
    [Windows.Automation.ControlType]::Button)
  $chevron = $taskbar.FindAll($descendants,
    [Windows.Automation.AndCondition]::new($automationId, $buttonType)) |
    Where-Object { $_.Current.Name -in @('Show hidden icons', 'Hide hidden icons', 'Показать скрытые значки', 'Скрыть скрытые значки') } |
    Select-Object -First 1
  if ($chevron) {
    $invoke = $null
    if ($chevron.TryGetCurrentPattern([Windows.Automation.InvokePattern]::Pattern, [ref]$invoke)) {
      $invoke.Invoke()
    } else {
      Click-Element $chevron
    }
  }
  for ($attempt = 0; !$icon -and $attempt -lt 30; $attempt++) {
    Start-Sleep -Milliseconds 200
    $icon = Find-FrostIcon
  }
}
if (!$icon) { throw 'The Frost notification icon is unavailable.' }
Click-Element $icon -Right

$menuClass = [Windows.Automation.PropertyCondition]::new($classProperty, '#32768')
$trayTitle = [Windows.Automation.PropertyCondition]::new($nameProperty, 'Frost Tray')
$entry = $null
for ($attempt = 0; !$entry -and $attempt -lt 30; $attempt++) {
  foreach ($popup in $desktop.FindAll($children, $menuClass)) {
    $entry = $popup.FindFirst($descendants, $labelCondition)
    if ($entry) { break }
  }
  if (!$entry) {
    $trayWin = $desktop.FindFirst($children, $trayTitle)
    if ($trayWin) { $entry = $trayWin.FindFirst($descendants, $labelCondition) }
  }
  if (!$entry) { Start-Sleep -Milliseconds 200 }
}
if (!$entry) { throw "The Frost tray menu did not contain '$Label'." }
if ($InspectOnly) {
  [FrostTrayInput]::keybd_event(27, 0, 0, [UIntPtr]::Zero)
  [FrostTrayInput]::keybd_event(27, 0, 2, [UIntPtr]::Zero)
} else {
  Click-Element $entry
}
