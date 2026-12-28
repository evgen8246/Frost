!include "LogicLib.nsh"

; Register available handlers for the current user. Windows owns the default choice.
!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr HKCU "Software\Classes\Frost.Torrent" "" "BitTorrent file"
  WriteRegStr HKCU "Software\Classes\Frost.Torrent\DefaultIcon" "" '"$INSTDIR\${MAINBINARYNAME}.exe",0'
  WriteRegStr HKCU "Software\Classes\Frost.Torrent\shell\open\command" "" '"$INSTDIR\${MAINBINARYNAME}.exe" "%1"'
  WriteRegStr HKCU "Software\Classes\.torrent\OpenWithProgids" "Frost.Torrent" ""

  ; Preserve ownership of the fallback across updates that normalize the install path.
  ReadRegStr $0 HKCR "magnet\shell\open\command" ""
  ReadRegStr $1 HKCU "Software\Frost\Capabilities" "MagnetFallbackCommand"
  ${If} $0 == ""
  ${OrIf} $0 == $1
    WriteRegStr HKCU "Software\Classes\magnet" "" "URL:Magnet Protocol"
    WriteRegStr HKCU "Software\Classes\magnet" "URL Protocol" ""
    WriteRegStr HKCU "Software\Classes\magnet\shell\open\command" "" '"$INSTDIR\${MAINBINARYNAME}.exe" "%1"'
    WriteRegStr HKCU "Software\Frost\Capabilities" "MagnetFallbackCommand" '"$INSTDIR\${MAINBINARYNAME}.exe" "%1"'
  ${EndIf}

  WriteRegStr HKCU "Software\Classes\Frost.Magnet" "" "Magnet link"
  WriteRegStr HKCU "Software\Classes\Frost.Magnet" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\Frost.Magnet\shell\open\command" "" '"$INSTDIR\${MAINBINARYNAME}.exe" "%1"'

  WriteRegStr HKCU "Software\Frost\Capabilities" "ApplicationName" "Frost"
  WriteRegStr HKCU "Software\Frost\Capabilities" "ApplicationDescription" "Frost BitTorrent client"
  WriteRegStr HKCU "Software\Frost\Capabilities\FileAssociations" ".torrent" "Frost.Torrent"
  WriteRegStr HKCU "Software\Frost\Capabilities\URLAssociations" "magnet" "Frost.Magnet"
  WriteRegStr HKCU "Software\RegisteredApplications" "Frost" "Software\Frost\Capabilities"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ; Use the registered spelling for the same directory so NSIS can remove its keys.
  ReadRegStr $0 SHCTX "${MANUPRODUCTKEY}" ""
  ${If} $0 != ""
  ${AndIf} $0 != $INSTDIR
    System::Call 'kernel32::GetLongPathNameW(w "$0", w .r1, i ${NSIS_MAX_STRLEN}) i.r2'
    System::Call 'kernel32::GetLongPathNameW(w "$INSTDIR", w .r3, i ${NSIS_MAX_STRLEN}) i.r4'
    ${If} $2 > 0
    ${AndIf} $2 < ${NSIS_MAX_STRLEN}
    ${AndIf} $2 == $4
    ${AndIf} $1 == $3
      StrCpy $INSTDIR $0
    ${EndIf}
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ReadRegStr $0 HKCU "Software\Classes\Frost.Torrent\shell\open\command" ""
  ${If} $0 == '"$INSTDIR\${MAINBINARYNAME}.exe" "%1"'
    DeleteRegValue HKCU "Software\Classes\.torrent\OpenWithProgids" "Frost.Torrent"
    DeleteRegKey HKCU "Software\Classes\Frost.Torrent"
  ${EndIf}
  ReadRegStr $0 HKCU "Software\Classes\Frost.Magnet\shell\open\command" ""
  ${If} $0 == '"$INSTDIR\${MAINBINARYNAME}.exe" "%1"'
    ${If} $UpdateMode <> 1
      ReadRegStr $0 HKCU "Software\Classes\magnet\shell\open\command" ""
      ReadRegStr $1 HKCU "Software\Frost\Capabilities" "MagnetFallbackCommand"
      ${If} $0 != ""
      ${AndIf} $0 == $1
        DeleteRegKey HKCU "Software\Classes\magnet"
      ${EndIf}
    ${EndIf}
    DeleteRegKey HKCU "Software\Classes\Frost.Magnet"
  ${EndIf}
  ReadRegStr $0 HKCU "Software\Classes\magnet\shell\open\command" ""
  ${If} $0 == '"$INSTDIR\${MAINBINARYNAME}.exe" "%1"'
    DeleteRegKey HKCU "Software\Classes\magnet"
  ${EndIf}
  ; Keep shared registrations while another Frost installation owns a handler.
  ReadRegStr $0 HKCU "Software\Classes\Frost.Torrent\shell\open\command" ""
  ReadRegStr $1 HKCU "Software\Classes\Frost.Magnet\shell\open\command" ""
  ${If} $0 == ""
  ${AndIf} $1 == ""
    ReadRegStr $0 HKCU "Software\RegisteredApplications" "Frost"
    ${If} $0 == "Software\Frost\Capabilities"
    ${AndIf} $UpdateMode <> 1
      DeleteRegValue HKCU "Software\RegisteredApplications" "Frost"
      DeleteRegKey HKCU "Software\Frost\Capabilities"
    ${EndIf}
    DeleteRegKey HKCU "Software\Classes\AppUserModelId\app.frost.torrent"
  ${EndIf}
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Frost"
  ${If} $UpdateMode <> 1
  ${AndIf} $0 == '"$INSTDIR\${MAINBINARYNAME}.exe" --background'
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Frost"
  ${EndIf}
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
