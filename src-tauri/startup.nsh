!macro NSIS_HOOK_POSTINSTALL
  ; Only retire the previous installer's own default sign-in command.
  Push $0
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Releve"
  StrCmp $0 '"$LOCALAPPDATA\Relève\releve.exe"' 0 +2
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Releve"
  Pop $0
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Pulse" '"$INSTDIR\pulse.exe"'
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Pulse"
!macroend
