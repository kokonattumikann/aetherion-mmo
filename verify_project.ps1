$ErrorActionPreference = "Continue"
$root = $PSScriptRoot
Set-Location $root
$log = Join-Path $root "verification.log"
$failed = $false
"=== Verification $(Get-Date -Format s) ===" | Set-Content -LiteralPath $log -Encoding UTF8
function Run-Step([string]$Name, [scriptblock]$Action, [bool]$Required) {
  Write-Host ""
  Write-Host "[$Name]" -ForegroundColor Cyan
  "`n[$Name]" | Add-Content -LiteralPath $log -Encoding UTF8
  & $Action 2>&1 | Tee-Object -FilePath $log -Append
  $code = $LASTEXITCODE
  if ($code -ne 0) {
    if ($Required) { $script:failed = $true; Write-Host "FAILED: $Name" -ForegroundColor Red }
    else { Write-Host "KNOWN ISSUES: $Name" -ForegroundColor Yellow }
  } else { Write-Host "OK: $Name" -ForegroundColor Green }
}
Run-Step "Git status" { git status --short } $false
Run-Step "ESLint (currently has known baseline issues)" { npm run lint } $false
Run-Step "Production build" { npm run build } $true
Run-Step "Diff whitespace check" { git diff --check } $true
Write-Host ""
if ($failed) { Write-Host "RESULT: Required checks failed. Do not commit." -ForegroundColor Red; exit 1 }
Write-Host "RESULT: Required checks passed. Review known ESLint issues and test multiplayer." -ForegroundColor Green
Write-Host "Log: verification.log"
exit 0
