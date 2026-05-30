# restore_pre_moya_stable.ps1
# Restores App.jsx and server.cjs to the latest backup before the problematic moya patches.
# Preferred restore point: bak_fix33_* = state just before fix33, usually after fix32 projectile sync.
# Fallbacks: fix32, fix31, fix30.
$Project = 'C:\Users\kakik\aetherion-mmo'
$App = Join-Path $Project 'src\App.jsx'
$Server = Join-Path $Project 'server.cjs'
$Order = @('fix33','fix32','fix31','fix30')
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'

Write-Host 'Project:' $Project
if (!(Test-Path $App)) { Write-Error "App.jsx not found: $App"; exit 1 }

Copy-Item $App "$App.before_pre_moya_restore_$stamp" -Force
Write-Host 'Current App.jsx backed up to:' "$App.before_pre_moya_restore_$stamp"

$appBak = $null
foreach ($tag in $Order) {
  $candidate = Get-ChildItem (Join-Path $Project 'src') -Filter "App.jsx.bak_${tag}_*" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($candidate) { $appBak = $candidate; break }
}
if ($null -eq $appBak) {
  Write-Error 'No suitable App.jsx.bak_fix33/fix32/fix31/fix30 backup found.'
  Write-Host 'Available App backups:'
  Get-ChildItem (Join-Path $Project 'src') -Filter 'App.jsx.bak_*' | Sort-Object LastWriteTime -Descending | Select-Object -First 30 | ForEach-Object { Write-Host $_.Name }
  exit 2
}
Copy-Item $appBak.FullName $App -Force
Write-Host 'Restored App.jsx from:' $appBak.FullName

if (Test-Path $Server) {
  Copy-Item $Server "$Server.before_pre_moya_restore_$stamp" -Force
  Write-Host 'Current server.cjs backed up to:' "$Server.before_pre_moya_restore_$stamp"

  $serverBak = $null
  foreach ($tag in $Order) {
    $candidate = Get-ChildItem $Project -Filter "server.cjs.bak_${tag}_*" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($candidate) { $serverBak = $candidate; break }
  }
  if ($serverBak) {
    Copy-Item $serverBak.FullName $Server -Force
    Write-Host 'Restored server.cjs from:' $serverBak.FullName
  } else {
    Write-Warning 'No suitable server.cjs backup found. server.cjs was not restored.'
  }
}

Write-Host 'Done. Close old server/vite/cloudflared windows, then run .\run_online.bat.'
