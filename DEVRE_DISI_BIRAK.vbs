Option Explicit
Dim shell, fso, folder, scriptPath, command, code
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
scriptPath = fso.BuildPath(folder, "scripts\disable.ps1")
command = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File " & Chr(34) & scriptPath & Chr(34)
code = shell.Run(command, 0, True)
If code = 0 Then
  MsgBox "Kurgu Atolyesi devre disi. Premiere'i tekrar acabilirsin. Projeler ve medya korundu.", 64, "Kurgu Atolyesi"
Else
  MsgBox "Devre disi birakilamadi. Once Premiere'i tamamen kapat. Ayrintilar icin scripts/disable.ps1 dosyasini PowerShell ile calistir.", 16, "Kurgu Atolyesi"
End If
