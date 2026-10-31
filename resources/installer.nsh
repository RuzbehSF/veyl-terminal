!macro customInstall
  WriteRegStr HKCU "Software\Classes\Directory\shell\Veyl" "" "Open in Veyl Terminal"
  WriteRegStr HKCU "Software\Classes\Directory\shell\Veyl" "Icon" '"$INSTDIR\Veyl.exe",0'
  WriteRegStr HKCU "Software\Classes\Directory\shell\Veyl\command" "" '"$INSTDIR\Veyl.exe" --cwd "%V"'

  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\Veyl" "" "Open in Veyl Terminal"
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\Veyl" "Icon" '"$INSTDIR\Veyl.exe",0'
  WriteRegStr HKCU "Software\Classes\Directory\Background\shell\Veyl\command" "" '"$INSTDIR\Veyl.exe" --cwd "%V"'

  WriteRegStr HKCU "Software\Classes\Drive\shell\Veyl" "" "Open in Veyl Terminal"
  WriteRegStr HKCU "Software\Classes\Drive\shell\Veyl" "Icon" '"$INSTDIR\Veyl.exe",0'
  WriteRegStr HKCU "Software\Classes\Drive\shell\Veyl\command" "" '"$INSTDIR\Veyl.exe" --cwd "%V"'
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\Directory\shell\Veyl"
  DeleteRegKey HKCU "Software\Classes\Directory\Background\shell\Veyl"
  DeleteRegKey HKCU "Software\Classes\Drive\shell\Veyl"
!macroend
