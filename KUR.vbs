Option Explicit
Dim shell, fso, folder, scriptPath, command, code
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
scriptPath = fso.BuildPath(folder, "scripts\install.ps1")
command = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File " & Chr(34) & scriptPath & Chr(34)
code = shell.Run(command, 0, True)
If code = 0 Then
  MsgBox "Kurgu Atolyesi kuruldu." & vbCrLf & "Premiere'i yeniden acip Window > Extensions > Kurgu Atolyesi menusunu kullan.", 64, "Kurgu Atolyesi"
Else
  MsgBox "Kurulum tamamlanamadi. Premiere'i tamamen kapat ve tam paketi cikarttigini kontrol et. Ayrintilar icin scripts/install.ps1 dosyasini PowerShell ile calistir.", 16, "Kurgu Atolyesi"
End If
