; Installateur de MeeTracks : pour l'utilisateur courant, sans droits administrateur.
Unicode true
!include MUI2.nsh
!include FileFunc.nsh
!define NOM "MeeTracks"
!define VERSION "1.0.0"
!define CLE "Software\Microsoft\Windows\CurrentVersion\Uninstall\MeeTracks"
Name "${NOM}"
OutFile "sortie\Installer-MeeTracks.exe"
InstallDir "$LOCALAPPDATA\Programs\MeeTracks"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "1.0.0.0"
VIAddVersionKey /LANG=1036 "ProductName" "${NOM}"
VIAddVersionKey /LANG=1036 "FileDescription" "Installateur de MeeTracks"
VIAddVersionKey /LANG=1036 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1036 "LegalCopyright" "MeeTunes"
!define MUI_ICON "ressources\icon.ico"
!define MUI_UNICON "ressources\icon.ico"
!define MUI_WELCOMEPAGE_TITLE "Installer MeeTracks"
!define MUI_WELCOMEPAGE_TEXT "MeeTracks, le studio de MeeTunes.$\r$\n$\r$\nIl faut environ 320 Mo de place. Clique sur Installer pour continuer."
!define MUI_WELCOMEFINISHPAGE_BITMAP_NOSTRETCH
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\MeeTracks.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Ouvrir MeeTracks"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"

!macro VERIFIER_FERME
  IfFileExists "$INSTDIR\MeeTracks.exe" 0 +7
  ClearErrors
  FileOpen $0 "$INSTDIR\MeeTracks.exe" a
  IfErrors 0 +3
  MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "MeeTracks est ouvert. Ferme-le, puis clique sur OK." /SD IDCANCEL IDOK -3
  Abort
  FileClose $0
!macroend

Section
  !insertmacro VERIFIER_FERME
  SetOutPath "$INSTDIR"
  File /r "sortie\win-unpacked\*.*"
  WriteUninstaller "$INSTDIR\Desinstaller.exe"
  CreateShortcut "$DESKTOP\MeeTracks.lnk" "$INSTDIR\MeeTracks.exe"
  CreateShortcut "$SMPROGRAMS\MeeTracks.lnk" "$INSTDIR\MeeTracks.exe"
  WriteRegStr HKCU "${CLE}" "DisplayName" "${NOM}"
  WriteRegStr HKCU "${CLE}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${CLE}" "Publisher" "MeeTunes"
  WriteRegStr HKCU "${CLE}" "DisplayIcon" "$INSTDIR\MeeTracks.exe"
  WriteRegStr HKCU "${CLE}" "UninstallString" '"$INSTDIR\Desinstaller.exe"'
  WriteRegDWORD HKCU "${CLE}" "NoModify" 1
  WriteRegDWORD HKCU "${CLE}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${CLE}" "EstimatedSize" "$0"
SectionEnd

; Les projets (dans AppData\Roaming\MeeTracks) sont gardés.
Section "Uninstall"
  !insertmacro VERIFIER_FERME
  Delete "$DESKTOP\MeeTracks.lnk"
  Delete "$SMPROGRAMS\MeeTracks.lnk"
  RMDir /r "$INSTDIR\locales"
  RMDir /r "$INSTDIR\resources"
  Delete "$INSTDIR\*.*"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${CLE}"
SectionEnd
