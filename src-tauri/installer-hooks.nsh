; NSIS installer hooks for Markdown Editor.
;
; Tauri's NSIS template inserts these macros when present:
;   !insertmacro NSIS_HOOK_POSTINSTALL    (after files + shortcuts are placed)
;   !insertmacro NSIS_HOOK_POSTUNINSTALL  (during uninstall, before $INSTDIR removal)
;
; The hooks register a per-user Markdown file association via a ProgID and add
; that ProgID to the "Open with" list of the .md / .markdown extensions. Only
; the current-user (HKCU) hive is touched so no elevation is needed and nothing
; global is left behind. Every value written here is removed again on uninstall.
;
; The file association covers the "Open with" entry and, because Tauri's own
; fileAssociations config already writes .md/.markdown defaults, the ProgID
; here supplies the shell\open\command those defaults point at.

!macro NSIS_HOOK_POSTINSTALL
  ; The ProgID the .md/.markdown defaults reference.
  WriteRegStr HKCU "Software\Classes\MarkdownEditor.Document" "" "Markdown document"
  WriteRegStr HKCU "Software\Classes\MarkdownEditor.Document\DefaultIcon" "" "$INSTDIR\Markdown Editor.exe,0"
  WriteRegStr HKCU "Software\Classes\MarkdownEditor.Document\shell\open\command" "" '"$INSTDIR\Markdown Editor.exe" "%1"'

  ; Offer the editor in the "Open with" list for both extensions without
  ; hijacking the user's current default handler.
  WriteRegStr HKCU "Software\Classes\.md\OpenWithProgids" "MarkdownEditor.Document" ""
  WriteRegStr HKCU "Software\Classes\.markdown\OpenWithProgids" "MarkdownEditor.Document" ""

  ; Ask the shell to refresh its association cache so the new entries appear.
  System::Call 'shell32::SHChangeNotify(i, i, i, i) (0x08000000, 0, 0, 0)'
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; Remove exactly what POSTINSTALL added: the ProgID and the two "Open with"
  ; entries. The .md/.markdown keys themselves are owned by the shell.
  DeleteRegKey HKCU "Software\Classes\MarkdownEditor.Document"
  DeleteRegValue HKCU "Software\Classes\.md\OpenWithProgids" "MarkdownEditor.Document"
  DeleteRegValue HKCU "Software\Classes\.markdown\OpenWithProgids" "MarkdownEditor.Document"

  System::Call 'shell32::SHChangeNotify(i, i, i, i) (0x08000000, 0, 0, 0)'
!macroend
