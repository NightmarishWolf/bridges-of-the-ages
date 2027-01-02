; The Windows installer. Installs for the current user, so it needs no administrator
Target amd64-unicode
!include MUI2.nsh
!define NAME "Bridges of the Ages"
!define KEYS "Software\Microsoft\Windows\CurrentVersion\Uninstall\BridgesOfTheAges"
Name "${NAME}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Bridges of the Ages"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "${VERSION}.0"
VIAddVersionKey ProductName "${NAME}"
VIAddVersionKey FileDescription "${NAME} Setup"
VIAddVersionKey FileVersion "${VERSION}"
VIAddVersionKey LegalCopyright "NightmarishWolf"
!define MUI_ICON icon.ico
!define MUI_UNICON icon.ico
!define MUI_FINISHPAGE_RUN "$INSTDIR\${NAME}.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Play ${NAME}"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English

; A running game keeps its file locked
!macro CLOSED
  again:
  ClearErrors
  Delete "$INSTDIR\${NAME}.exe"
  IfErrors 0 closed
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "${NAME} is still open. Close it, then choose Retry." /SD IDCANCEL IDRETRY again
    Abort
  closed:
!macroend

Section
  !insertmacro CLOSED
  RMDir /r "$INSTDIR\resources"
  SetOutPath "$INSTDIR"
  File /r "${FILES}\*.*"
  CreateShortcut "$SMPROGRAMS\${NAME}.lnk" "$INSTDIR\${NAME}.exe"
  CreateShortcut "$DESKTOP\${NAME}.lnk" "$INSTDIR\${NAME}.exe"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "${KEYS}" DisplayName "${NAME}"
  WriteRegStr HKCU "${KEYS}" DisplayVersion "${VERSION}"
  WriteRegStr HKCU "${KEYS}" Publisher "NightmarishWolf"
  WriteRegStr HKCU "${KEYS}" DisplayIcon "$INSTDIR\${NAME}.exe"
  WriteRegStr HKCU "${KEYS}" UninstallString '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEYS}" NoModify 1
  WriteRegDWORD HKCU "${KEYS}" NoRepair 1
SectionEnd

; Progress is kept, in AppData\Roaming, for when the game is installed again
Section Uninstall
  !insertmacro CLOSED
  Delete "$SMPROGRAMS\${NAME}.lnk"
  Delete "$DESKTOP\${NAME}.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\Bridges of the Ages"
  DeleteRegKey HKCU "${KEYS}"
SectionEnd
