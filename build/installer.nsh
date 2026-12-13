; Use a distinct icon path so Windows Search can retire the old full-body
; thumbnail. Respect shortcuts the user has removed between upgrades.
!macro customInstall
  ${if} ${FileExists} "$newStartMenuLink"
    CreateShortCut "$newStartMenuLink" "$appExe" "" "$INSTDIR\resources\bobee-head.ico" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "$newStartMenuLink" "${APP_ID}"
  ${endif}
  ${if} ${FileExists} "$newDesktopLink"
    CreateShortCut "$newDesktopLink" "$appExe" "" "$INSTDIR\resources\bobee-head.ico" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
  ${endif}
!macroend

!macro customUnInstall
  ; Remove the autostart entry only on a real uninstall. During an upgrade
  ; the old uninstaller also runs, and deleting it there would switch
  ; "Start with Windows" off after every update.
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.Bobee"
  ${endIf}
!macroend
