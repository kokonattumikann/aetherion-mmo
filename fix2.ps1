# fix2.ps1
$Path = "C:\Users\kakik\aetherion-mmo\src\App.jsx"
if (!(Test-Path $Path)) { throw "File not found: $Path" }

# Backup
$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$bak = "$Path.bak2_$stamp"
Copy-Item $Path $bak -Force
Write-Host "Backup2: $bak" -ForegroundColor Green

# Load
$code = Get-Content $Path -Raw -Encoding UTF8

# 1) HTMLエスケープをデコード（&amp; &lt; &gt; などを元に戻す）
Add-Type -AssemblyName System.Web
$decoded = [System.Net.WebUtility]::HtmlDecode($code)
if ($decoded -ne $code) {
  $code = $decoded
  Write-Host "✔ HTML entities decoded (fixed &amp; &lt; &gt; etc.)" -ForegroundColor Green
}

# 2) 念のため、残ってたら置換（保険）
$code = $code -replace '&amp;', '&'
$code = $code -replace '&lt;', '<'
$code = $code -replace '&gt;', '>'
$code = $code -replace '&quot;', '"'

# 3) Shop UI: inTown -> inShop
$code = $code -replace '\{ui\s*&&\s*ui\.inTown\s*&&\s*\(', '{ui && ui.inShop && ('

# 4) BarUI が無いなら追加（テンプレ文字列を使わず安全な書き方）
if ($code -notmatch 'function\s+BarUI\s*\(') {
$barUI = @"
function BarUI({ label, cur, max, color }) {
  const pct = Math.max(0, Math.min(1, cur / (max || 1)));
  const widthStr = (pct * 100) + "%";
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#94a3b8", marginBottom: 3 }}>
        <span>{label}</span>
        <span>{cur}/{max}</span>
      </div>
      <div style={{ height: 10, background: "rgba(255,255,255,0.08)", borderRadius: 6, overflow: "hidden" }}>
        <div style={{
          height: "100%",
          width: widthStr,
          background: color,
          borderRadius: 6,
          transition: "width 0.15s linear",
          boxShadow: "0 0 10px " + color + "66",
        }} />
      </div>
    </div>
  );
}

"@
  # btnStyle の直前に差し込む
  if ($code -match 'function\s+btnStyle\s*\(') {
    $code = $code -replace '(?s)\nfunction\s+btnStyle\s*\(', "`n$barUI`nfunction btnStyle("
    Write-Host "✔ BarUI inserted" -ForegroundColor Green
  } else {
    Write-Host "⚠ btnStyle not found, BarUI not inserted" -ForegroundColor Yellow
  }
} else {
  Write-Host "✔ BarUI already exists" -ForegroundColor Green
}

# 5) HP/MPテキスト→バー（見つかれば置換）
#   「HP ${ui.hp}/${ui.maxHp} MP ${ui.mp}/${ui.maxMp}」の形を狙う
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

$pattern = '(\{ui\s*\?\s*`HP\s*\$\{ui\.hp\}\/\$\{ui\.maxHp\}\s*MP\s*\$\{ui\.mp\}\/\$\{ui\.maxMp\}.*?`\s*:\s*\"loading\.\.\.\"\s*\})'
if ($code -match $pattern) {
  $code = [System.Text.RegularExpressions.Regex]::Replace($code, $pattern, $barsBlock, 1)
  Write-Host "✔ HP/MP text replaced with bars" -ForegroundColor Green
} else {
  Write-Host "⚠ HP/MP text block not found (skip)" -ForegroundColor Yellow
}

# Save
Set-Content -Path $Path -Value $code -Encoding UTF8
Write-Host "Saved: $Path" -ForegroundColor Green

# Verify: エスケープが残ってないかチェック
Write-Host "`n---- Check for leftover HTML entities ----" -ForegroundColor Cyan
Select-String -Path $Path -Pattern '&amp;|&lt;|&gt;|&quot;' -List |
  ForEach-Object { "FOUND: " + $_.Line.Trim() } |
  Write-Host

Write-Host "`n---- Key lines ----" -ForegroundColor Cyan
Select-String -Path $Path -Pattern 'ui\.inShop|function BarUI|label="HP"|btnStyle' |
  ForEach-Object { "{0,5}: {1}" -f $_.LineNumber, $_.Line.Trim() } |
  Write-Host