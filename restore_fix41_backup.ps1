# restore_fix41_backup.ps1
# Restores App.jsx and server.cjs from the latest backups created before fix41.
# Run from anywhere. It targets C:\Users\kakik\aetherion-mmo.
$Project = 'C:\Users\kakik\aetherion-mmo'
$App = Join-Path $Project 'src\App.jsx'
$Server = Join-Path $Project 'server.cjs'

Write-Host 'Project:' $Project

if (!(Test-Path $App)) { Write-Error "App.jsx not found: $App"; exit 1 }

$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
Copy-Item $App "$App.before_restore_$stamp" -Force
Write-Host 'Current App.jsx backed up to:' "$App.before_restore_$stamp"

$appBak = Get-ChildItem (Join-Path $Project 'src') -Filter 'App.jsx.bak_fix41_*' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($null -eq $appBak) {
  Write-Error 'No App.jsx.bak_fix41_* backup found in src folder.'
  Write-Host 'Available App backups:'
  Get-ChildItem (Join-Path $Project 'src') -Filter 'App.jsx.bak_*' | Sort-Object LastWriteTime -Descending | Select-Object -First 20 | ForEach-Object { Write-Host $_.Name }
  exit 2
}
Copy-Item $appBak.FullName $App -Force
Write-Host 'Restored App.jsx from:' $appBak.FullName

if (Test-Path $Server) {
  Copy-Item $Server "$Server.before_restore_$stamp" -Force
  Write-Host 'Current server.cjs backed up to:' "$Server.before_restore_$stamp"
  $serverBak = Get-ChildItem $Project -Filter 'server.cjs.bak_fix41_*' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($null -ne $serverBak) {
    Copy-Item $serverBak.FullName $Server -Force
    Write-Host 'Restored server.cjs from:' $serverBak.FullName
  } else {
    Write-Warning 'No server.cjs.bak_fix41_* found. server.cjs was not restored.'
  }
}

Write-Host 'Done. Close old windows and run .\run_online.bat again.'
