# fix.ps1
$Path = "C:\Users\kakik\aetherion-mmo\src\App.jsx"
if (!(Test-Path $Path)) { throw "File not found: $Path" }

# --- Backup ---
$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$bak = "$Path.bak_$stamp"
Copy-Item $Path $bak -Force
Write-Host "Backup: $bak" -ForegroundColor Green

# --- Load ---
$code = Get-Content $Path -Raw -Encoding UTF8

function Replace-First([string]$text, [string]$pattern, [string]$replacement) {
  $re = [regex]::new($pattern, [System.Text.RegularExpressions.RegexOptions]::Singleline)
  if (-not $re.IsMatch($text)) { return @{ Changed=$false; Text=$text } }
  $newText = $re.Replace($text, $replacement, 1)
  return @{ Changed=$true; Text=$newText }
}

function Insert-Before([string]$text, [string]$needlePattern, [string]$insertText) {
  $re = [regex]::new($needlePattern, [System.Text.RegularExpressions.RegexOptions]::Singleline)
  $m = $re.Match($text)
  if (-not $m.Success) { return @{ Changed=$false; Text=$text } }
  $pos = $m.Index
  $newText = $text.Substring(0, $pos) + $insertText + "`r`n" + $text.Substring($pos)
  return @{ Changed=$true; Text=$newText }
}

$changedAny = $false

# ============================================================
# A) 雑貨屋UI：ui.inTown ではなく ui.inShop の時だけ表示
# ============================================================
if ($code -match '\{ui\s*&&\s*ui\.inTown\s*&&\s*\(') {
  $code = $code -replace '\{ui\s*&&\s*ui\.inTown\s*&&\s*\(', '{ui && ui.inShop && ('
  Write-Host "✔ Shop UI: inTown -> inShop" -ForegroundColor Green
  $changedAny = $true
} else {
  Write-Host "⚠ Shop UI block not found (maybe already fixed)." -ForegroundColor Yellow
}

# ============================================================
# B) BarUI を btnStyle の直前に追加（未存在なら）
# ============================================================
if ($code -notmatch 'function\s+BarUI\s*\(') {
  $barUI = @"
function BarUI({ label, cur, max, color }) {
  const pct = Math.max(0, Math.min(1, cur / (max || 1)));
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#94a3b8", marginBottom: 3 }}>
        <span>{label}</span>
        <span>{cur}/{max}</span>
      </div>
      <div style={{ height: 10, background: "rgba(255,255,255,0.08)", borderRadius: 6, overflow: "hidden" }}>
        <div style={{
          height: "100%",
          width: `${pct * 100}%`,
          background: color,
          borderRadius: 6,
          transition: "width 0.15s linear",
          boxShadow: `0 0 10px ${color}66`,
        }} />
      </div>
    </div>
  );
}

"@

  $ins = Insert-Before $code 'function\s+btnStyle\s*\(' $barUI
  $code = $ins.Text
  if ($ins.Changed) {
    Write-Host "✔ Inserted BarUI before btnStyle" -ForegroundColor Green
    $changedAny = $true
  } else {
    Write-Host "⚠ Could not find btnStyle(...) to insert BarUI before." -ForegroundColor Yellow
  }
} else {
  Write-Host "✔ BarUI already exists (skip)" -ForegroundColor Green
}

# ============================================================
# C) 右UIのHP/MPテキスト → バー表示へ（見つかった場合のみ）
#    ※あなたのコードが「HP ${ui.hp}/${ui.maxHp} MP ...」の形ならヒットします
# ============================================================
$barsBlock = @"
{ui ? (
  <>
    <BarUI
      label="HP"
      cur={ui.hp}
      max={ui.maxHp}
      color={ui.hp / ui.maxHp > 0.5 ? "#4ade80" : ui.hp / ui.maxHp > 0.25 ? "#fbbf24" : "#ef4444"}
    />
    <BarUI label="MP" cur={ui.mp} max={ui.maxMp} color="#818cf8" />
  </>
) : (
  "loading..."
)}
"@

# 「HP ${ui.hp}/${ui.maxHp} MP ${ui.mp}/${ui.maxMp}」に近い部分を探して置換
$rep = Replace-First $code '(\{ui\s*\?\s*`HP\s*\$\{ui\.hp\}\/\$\{ui\.maxHp\}\s*MP\s*\$\{ui\.mp\}\/\$\{ui\.maxMp\}.*?`\s*:\s*\"loading\.\.\.\"\s*\})' $barsBlock
if ($rep.Changed) {
  $code = $rep.Text
  Write-Host "✔ Replaced HP/MP text with bars" -ForegroundColor Green
  $changedAny = $true
} else {
  Write-Host "⚠ HP/MP text block not found (your UI may be different). We'll just insert BarUI; you may replace manually." -ForegroundColor Yellow
}

# --- Save ---
Set-Content -Path $Path -Value $code -Encoding UTF8
Write-Host "Saved: $Path" -ForegroundColor Green

# --- Verify / Hints ---
Write-Host "`n---- Verify hints ----" -ForegroundColor Cyan
Select-String -Path $Path -Pattern 'ui\.inShop|function BarUI|label="HP"|window\.visualViewport|ResizeObserver' |
  ForEach-Object { "{0,5}: {1}" -f $_.LineNumber, $_.Line.Trim() } |
  Write-Host

if (-not $changedAny) {
  Write-Host "`n⚠ Nothing changed. That usually means the patterns didn't match your current App.jsx." -ForegroundColor Yellow
  Write-Host "If so, paste (1) the right panel UI block around HP/MP and (2) the shop block, and I will tailor the patch." -ForegroundColor Yellow
}