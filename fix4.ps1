# fix4.ps1 - 初回デカ問題の最終対策 + ゴールド表示復活
$Path = "C:\Users\kakik\aetherion-mmo\src\App.jsx"
if (!(Test-Path $Path)) { throw "File not found: $Path" }

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$bak = "$Path.bak4_$stamp"
Copy-Item $Path $bak -Force
Write-Host "Backup4: $bak" -ForegroundColor Green

$code = Get-Content $Path -Raw -Encoding UTF8

# ------------------------------------------------------------
# A) 初回デカ問題：game画面へ切替時にresizeを強制発火するuseEffectを追加
#    - 既存calc()がwindow.resizeにぶら下がっている前提（fix3や類似がある想定）
#    - 2回投げる（0ms / 120ms）でレイアウト確定後も拾える
# ------------------------------------------------------------
if ($code -notmatch 'FORCE_RESIZE_ON_GAME') {
$inject = @"
  // FORCE_RESIZE_ON_GAME: ゲーム画面に入った瞬間に再計算（初回だけデカい問題の確実対策）
  useEffect(() => {
    if (screen !== "game") return;
    const fire = () => window.dispatchEvent(new Event("resize"));
    const t1 = setTimeout(fire, 0);
    const t2 = setTimeout(fire, 120);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [screen]);
"@

  # view state の直後に挿入（見つからなければ末尾近くに入れる）
  if ($code -match 'const\s+\[view,\s*setView\]\s*=\s*useState') {
    $code = $code -replace '(const\s+\[view,\s*setView\]\s*=\s*useState[^\n]*\n)', "`$1`n$inject`n"
    Write-Host "✔ Added FORCE_RESIZE_ON_GAME effect" -ForegroundColor Green
  } else {
    $code = $code + "`n`n" + $inject + "`n"
    Write-Host "⚠ Could not find view state; appended FORCE_RESIZE_ON_GAME at end of component area" -ForegroundColor Yellow
  }
} else {
  Write-Host "✔ FORCE_RESIZE_ON_GAME already exists (skip)" -ForegroundColor Green
}

# ------------------------------------------------------------
# B) ゴールド表示を復活（右UIのヘッダーに 💰{ui.gold}G を追加）
#    - 典型パターン：<div style={{ fontWeight: 900 }}>{playerName}</div>
# ------------------------------------------------------------
$before = $code
$code = $code -replace '<div\s+style=\{\{\s*fontWeight:\s*900\s*\}\}\>\s*\{playerName\}\s*<\/div>',
'<div style={{ display: "flex", alignItems: "center", gap: 10 }}><div style={{ fontWeight: 900 }}>{playerName}</div>{ui && <div style={{ marginLeft: "auto", color: "#ffd700", fontWeight: 900 }}>💰{ui.gold}G</div>}</div>'

if ($code -ne $before) {
  Write-Host "✔ Gold display restored near playerName" -ForegroundColor Green
} else {
  Write-Host "⚠ Could not patch gold display automatically (pattern not found). We'll show manual lines." -ForegroundColor Yellow
}

Set-Content -Path $Path -Value $code -Encoding UTF8
Write-Host "Saved: $Path" -ForegroundColor Green

Write-Host "`n---- Hints ----" -ForegroundColor Cyan
Select-String -Path $Path -Pattern 'FORCE_RESIZE_ON_GAME|dispatchEvent\(new Event\("resize"\)\)|💰\{ui\.gold\}G' |
  ForEach-Object { "{0,5}: {1}" -f $_.LineNumber, $_.Line.Trim() } |
  Write-Host
