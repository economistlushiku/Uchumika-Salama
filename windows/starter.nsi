; "Uchumika Salama.exe" in the installed folder: starts the program without a black console window.
Unicode true
!include "FileFunc.nsh"
Name "Uchumika Salama"
OutFile "stage\Uchumika Salama.exe"
RequestExecutionLevel user
SilentInstall silent
Icon "stage\salama.ico"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Uchumika Salama"
VIAddVersionKey "FileDescription" "Uchumika Salama"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "CompanyName" "JELFx - Eliya Lushiku"
VIAddVersionKey "LegalCopyright" "Eliya Lushiku"
Section
  ${GetParameters} $R0
  nsExec::Exec '"$EXEDIR\node\node.exe" "$EXEDIR\app\launcher.js" $R0'
SectionEnd
