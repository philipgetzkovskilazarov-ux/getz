; Затваря работещо копие при обновяване: първо учтиво, после принудително. Без PowerShell проверката на electron-builder.
!macro customCheckAppRunning
  nsExec::Exec `"$SYSDIR\taskkill.exe" /IM "${APP_EXECUTABLE_FILENAME}"`
  Pop $R0
  ${if} $R0 == 0
    Sleep 1500
    nsExec::Exec `"$SYSDIR\taskkill.exe" /F /IM "${APP_EXECUTABLE_FILENAME}"`
    Pop $R0
    Sleep 500
  ${endif}
!macroend
