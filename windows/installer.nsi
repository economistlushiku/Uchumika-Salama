; Uchumika Salama - Windows installer (NSIS), built on Linux with: makensis -DVERSION=x.y.z installer.nsi
Unicode true
!define APPNAME "Uchumika Salama"
!ifndef VERSION
  !define VERSION "0.0.0"
!endif
Name "Uchumika Salama"
OutFile "..\dist\Uchumika-Salama-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\UchumikaSalama"
SetCompressor /SOLID lzma
Icon "stage\salama.ico"
UninstallIcon "stage\salama.ico"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Uchumika Salama"
VIAddVersionKey "FileDescription" "Uchumika Salama installer"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "CompanyName" "JELFx - Eliya Lushiku"
VIAddVersionKey "LegalCopyright" "Eliya Lushiku"
!include "MUI2.nsh"
!define MUI_ICON "stage\salama.ico"
!define MUI_UNICON "stage\salama.ico"
!define MUI_COMPONENTSPAGE_NODESC
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_FUNCTION StartApp
!define MUI_FINISHPAGE_RUN_TEXT "Start Uchumika Salama now"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function StartApp
  ExecShell "" "$DESKTOP\${APPNAME}.lnk"
FunctionEnd

Section "Uchumika Salama" SecMain
  SectionIn RO
  ; close an older copy that is still running from this folder, so its files can be replaced
  nsExec::Exec `powershell -NoProfile -WindowStyle Hidden -Command "Get-Process node,'${APPNAME}' -ErrorAction SilentlyContinue | Where-Object { $$_.Path -like '$INSTDIR*' } | Stop-Process -Force"`
  Sleep 500
  SetOutPath "$INSTDIR"
  File "stage\salama.ico"
  File "stage\${APPNAME}.exe"
  SetOutPath "$INSTDIR\node"
  File "stage\node\node.exe"
  RMDir /r "$INSTDIR\app"
  SetOutPath "$INSTDIR\app"
  File /r "stage\app\*.*"
  SetOutPath "$INSTDIR"
  CreateDirectory "$SMPROGRAMS\${APPNAME}"
  CreateShortcut "$SMPROGRAMS\${APPNAME}\${APPNAME}.lnk" "$INSTDIR\${APPNAME}.exe" "" "$INSTDIR\salama.ico" 0
  CreateShortcut "$SMPROGRAMS\${APPNAME}\Uninstall ${APPNAME}.lnk" "$INSTDIR\uninstall.exe"
  CreateShortcut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\${APPNAME}.exe" "" "$INSTDIR\salama.ico" 0
  WriteUninstaller "$INSTDIR\uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaSalama" "DisplayName" "Uchumika Salama"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaSalama" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaSalama" "Publisher" "JELFx - Eliya Lushiku"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaSalama" "DisplayIcon" "$INSTDIR\salama.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaSalama" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaSalama" "NoModify" 1
SectionEnd

Section "Start with Windows, to be notified" SecStart
  CreateShortcut "$SMSTARTUP\${APPNAME}.lnk" "$INSTDIR\${APPNAME}.exe" "--panel" "$INSTDIR\salama.ico" 0
SectionEnd

Section "Uninstall"
  nsExec::Exec `powershell -NoProfile -WindowStyle Hidden -Command "Get-Process node,'${APPNAME}' -ErrorAction SilentlyContinue | Where-Object { $$_.Path -like '$INSTDIR*' } | Stop-Process -Force"`
  Delete "$DESKTOP\${APPNAME}.lnk"
  Delete "$SMSTARTUP\${APPNAME}.lnk"
  RMDir /r "$SMPROGRAMS\${APPNAME}"
  RMDir /r "$INSTDIR\app"
  RMDir /r "$INSTDIR\node"
  Delete "$INSTDIR\salama.ico"
  Delete "$INSTDIR\${APPNAME}.exe"
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaSalama"
SectionEnd
