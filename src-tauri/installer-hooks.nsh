!include "LogicLib.nsh"

; Register available handlers for the current user. Windows owns the default choice.
!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr HKCU "Software\Classes\Frost.Torrent" "" "BitTorrent file"
  WriteRegStr HKCU "Software\Classes\Frost.Torrent\DefaultIcon" "" '$"$INSTDIR\${MAINBINARYNAME}.exe$",0'
  WriteRegStr HKCU "Software\Classes\Frost.Torrent\shell\open\command" "" '$"$INSTDIR\${MAINBINARYNAME}.exe$" $"%1$"'
  WriteRegStr HKCU "Software\Classes\.torrent\OpenWithProgids" "Frost.Torrent" ""

  WriteRegStr HKCU "Software\Classes\Frost.Magnet" "" "Magnet link"
  WriteRegStr HKCU "Software\Classes\Frost.Magnet" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\Frost.Magnet\shell\open\command" "" '$"$INSTDIR\${MAINBINARYNAME}.exe$" $"%1$"'

  WriteRegStr HKCU "Software\Frost\Capabilities" "ApplicationName" "Frost"
  WriteRegStr HKCU "Software\Frost\Capabilities" "ApplicationDescription" "Frost BitTorrent client"
  WriteRegStr HKCU "Software\Frost\Capabilities\FileAssociations" ".torrent" "Frost.Torrent"
  WriteRegStr HKCU "Software\Frost\Capabilities\URLAssociations" "magnet" "Frost.Magnet"
  WriteRegStr HKCU "Software\RegisteredApplications" "Frost" "Software\Frost\Capabilities"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ReadRegStr $0 HKCU "Software\Classes\Frost.Torrent\shell\open\command" ""
  ${If} $0 == '$"$INSTDIR\${MAINBINARYNAME}.exe$" $"%1$"'
    DeleteRegValue HKCU "Software\Classes\.torrent\OpenWithProgids" "Frost.Torrent"
    DeleteRegKey HKCU "Software\Classes\Frost.Torrent"
  ${EndIf}
  ReadRegStr $0 HKCU "Software\Classes\Frost.Magnet\shell\open\command" ""
  ${If} $0 == '$"$INSTDIR\${MAINBINARYNAME}.exe$" $"%1$"'
    DeleteRegKey HKCU "Software\Classes\Frost.Magnet"
  ${EndIf}
  ReadRegStr $0 HKCU "Software\RegisteredApplications" "Frost"
  ${If} $0 == "Software\Frost\Capabilities"
    DeleteRegValue HKCU "Software\RegisteredApplications" "Frost"
    DeleteRegKey HKCU "Software\Frost\Capabilities"
  ${EndIf}
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Frost"
  ${If} $0 == '$"$INSTDIR\${MAINBINARYNAME}.exe$" --background'
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Frost"
  ${EndIf}
  DeleteRegKey HKCU "Software\Classes\AppUserModelId\app.frost.torrent"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
