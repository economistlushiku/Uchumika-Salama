; Uchumika Salama - portable Windows program (no installation). Built with: makensis -DVERSION=x.y.z portable.nsi
; It unpacks itself to a temporary folder each time it starts. The school's data stays online (Firebase) and in the browser profile.
Unicode true
!ifndef VERSION
  !define VERSION "0.0.0"
!endif
Name "Uchumika Salama"
OutFile "..\dist\Uchumika-Salama-Portable.exe"
RequestExecutionLevel user
SilentInstall silent
SetCompressor /SOLID lzma
Icon "stage\salama.ico"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Uchumika Salama (portable)"
VIAddVersionKey "FileDescription" "Uchumika Salama"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "CompanyName" "JELFx - Eliya Lushiku"
VIAddVersionKey "LegalCopyright" "Eliya Lushiku"

Section
  InitPluginsDir
  SetOutPath "$PLUGINSDIR\node"
  File "stage\node\node.exe"
  SetOutPath "$PLUGINSDIR\app"
  File /r "stage\app\*.*"
  SetOutPath "$EXEDIR"
  nsExec::Exec '"$PLUGINSDIR\node\node.exe" "$PLUGINSDIR\app\launcher.js"'
SectionEnd
