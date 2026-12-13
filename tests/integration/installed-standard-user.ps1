param(
  [Parameter(Mandatory)][string]$Installer,
  [string]$Edge,
  [switch]$UnderTestAccount
)

$ErrorActionPreference = 'Stop'
if ($UnderTestAccount) {
  $stage = 'account'
  trap {
    if ($stage) { Write-Host "Q09 failed stage=$stage" }
    break
  }
  $node = Join-Path (Split-Path -Parent $Installer) 'node.exe'
  if (!(Test-Path -LiteralPath $node)) { $node = 'node' }
  $principal = [Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())
  if ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Q09 requires a standard Windows account.'
  }
  # Start-Process -Credential can inherit the caller's environment even
  # with LoadUserProfile. Resolve the new local account by its token SID.
  $stage = 'profile'
  $sid = $principal.Identity.User.Value
  $profileKey = "HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\ProfileList\$sid"
  $homePath = (Get-Item -LiteralPath $profileKey).GetValue('ProfileImagePath')
  if (![IO.Path]::IsPathFullyQualified($homePath) -or !(Test-Path -LiteralPath $homePath -PathType Container)) {
    throw 'The test account has no local profile.'
  }
  $env:USERPROFILE = $homePath
  $env:LOCALAPPDATA = Join-Path $homePath 'AppData\Local'
  $env:APPDATA = Join-Path $homePath 'AppData\Roaming'
  $tempPath = Join-Path $env:LOCALAPPDATA 'Temp'
  $env:TEMP = $env:TMP = [IO.Directory]::CreateDirectory($tempPath).FullName
  $stage = 'install'
  $setup = Start-Process $Installer -ArgumentList '/S' -PassThru -Wait
  if ($setup.ExitCode -ne 0) { throw "The NSIS installer exited with $($setup.ExitCode)." }
  $stage = 'registration'
  $installed = (Get-Item 'HKCU:\Software\Frost\Frost').GetValue('')
  $stage = 'install-path'
  if (![IO.Path]::IsPathFullyQualified($installed) -or
      ![IO.Path]::GetFullPath($installed).StartsWith("$env:LOCALAPPDATA\", [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Expected a per-user installation under LocalAppData.'
  }
  $stage = 'executable'
  $binary = Join-Path $installed 'frost.exe'
  if (!(Test-Path -LiteralPath $binary)) { throw 'The installer did not create the user-local Frost executable.' }
  $stage = 'associations'
  try {
    & .\tests\integration\associations.smoke.ps1 -Node $node
    if ($Edge) {
      # A separate diagnostic, not part of the installer verdict.
      try {
        $profileDir = (New-Item -ItemType Directory -Path (Join-Path $tempPath "frost-control-$([guid]::NewGuid())")).FullName
        & $node .\tests\integration\logon-setting.mjs $binary $Edge probe $profileDir
        Write-Host "Standard driver exit=$LASTEXITCODE"
      } catch {
        Write-Host 'Standard driver unavailable'
      }
    }
  } catch {
    Write-Host "Q09 failed stage=$stage"
    throw
  } finally {
    $stage = 'uninstall'
    $uninstall = Start-Process (Join-Path $installed 'uninstall.exe') -ArgumentList '/S' -PassThru -Wait
    if ($uninstall.ExitCode -ne 0) { throw "The NSIS uninstaller exited with $($uninstall.ExitCode)." }
    $stage = 'cleanup'
    if ((Test-Path -LiteralPath $binary) -or
        (Test-Path 'HKCU:\Software\Classes\Frost.Torrent') -or
        (Test-Path 'HKCU:\Software\Classes\Frost.Magnet')) {
      throw 'The uninstaller left the executable or Frost shell associations.'
    }
    $stage = $null
  }
  return
}

$name = "FrostQA$([guid]::NewGuid().ToString('N').Substring(0, 8))"
$password = ConvertTo-SecureString ("Aa1!$([guid]::NewGuid().ToString('N'))") -AsPlainText -Force
$account = New-LocalUser -Name $name -Password $password
try {
  $users = Get-LocalGroup -SID 'S-1-5-32-545'
  if ($account.SID -notin (Get-LocalGroupMember -Group $users).SID) {
    Add-LocalGroupMember -Group $users -Member $account
  }
  $directory = (New-Item -ItemType Directory -Path (Join-Path $env:PUBLIC $name)).FullName
  $acl = Get-Acl -LiteralPath $directory
  $rule = [Security.AccessControl.FileSystemAccessRule]::new(
    $account.SID, 'Modify', 'ContainerInherit, ObjectInherit', 'None', 'Allow'
  )
  $acl.AddAccessRule($rule)
  Set-Acl -LiteralPath $directory -AclObject $acl
  Copy-Item (Join-Path $PSScriptRoot '..') (Join-Path $directory 'tests') -Recurse
  $path = Join-Path $directory 'tests\integration\installed-standard-user.ps1'
  $stdout = Join-Path $directory 'standard.stdout'
  $stderr = Join-Path $directory 'standard.stderr'
  $credential = [PSCredential]::new("$env:COMPUTERNAME\$name", $password)
  $arguments = '-NoProfile -ExecutionPolicy Bypass -File "{0}" -Installer "{1}" -UnderTestAccount' -f $path, $Installer
  if ($Edge) {
    $driverCopy = Join-Path $directory 'msedgedriver.exe'
    try {
      Copy-Item -LiteralPath $Edge -Destination $driverCopy
      $arguments += ' -Edge "{0}"' -f $driverCopy
    } catch {
      Write-Host 'Standard driver copy unavailable. Continuing Q09 without the driver probe.'
    }
  }
  $child = Start-Process (Get-Process -Id $PID).Path -ArgumentList $arguments -Credential $credential `
    -LoadUserProfile -WorkingDirectory $directory -RedirectStandardOutput $stdout -RedirectStandardError $stderr -Wait -PassThru
  Get-Content -LiteralPath $stdout, $stderr -Encoding UTF8 | ForEach-Object { Write-Host $_ }
  if ($child.ExitCode -ne 0) {
    $stages = foreach ($line in Get-Content -LiteralPath $stdout -Encoding UTF8) {
      if ($line -cmatch '^Q09 failed stage=(account|profile|install|registration|install-path|executable|associations|uninstall|cleanup)$') {
        $Matches[1]
      }
    }
    if (!$stages) { $stages = 'child startup or unexpected termination' }
    throw "The standard-account test exited with $($child.ExitCode) during $($stages -join ', ')."
  }
  Write-Host '::notice title=Windows 11 Q09::A standard account installed Frost, used both shell handlers and uninstalled it.'
  if ($Edge) {
    $result = 'unavailable'
    foreach ($line in Get-Content -LiteralPath $stdout -Encoding UTF8) {
      if ($line -cmatch '^Standard driver exit=(0|1)$') { $result = $Matches[1] }
    }
    return $result
  }
} finally {
  Remove-LocalUser -Name $name
}
