# fix6.ps1
# Add mobile touch controls to App.jsx

$Path = "C $Path -Raw -Encoding UTF8$Path = "C:\Users\kakik\aetherion-mmo\src\App.jsx"

if ($code -match 'MOBILE_TOUCH_CONTROLS') {
  Write-Host "Mobile touch controls already exist. Skipped." -ForegroundColor Yellow
  exit
}

$mobile = @'
        {/* MOBILE_TOUCH_CONTROLS */}
        <style>{`
          .mobile-touch-controls {
            position: fixed;
            left: 12px;
            right: 12px;
            bottom: 12px;
            z-index: 9999;
            pointer-events: none;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            gap: 12px;
            user-select: none;
            touch-action: none;
          }

          .mobile-touch-pad,
          .mobile-action-pad {
            pointer-events: auto;
            background: rgba(0, 0, 0, 0.38);
            border: 1px solid rgba(255,255,255,0.18);
            border-radius: 18px;
            padding: 10px;
            backdrop-filter: blur(6px);
          }

          .mobile-touch-pad {
            display: grid;
            grid-template-columns: repeat(3, 52px);
            grid-template-rows: repeat(3, 52px);
            gap: 6px;
          }

          .mobile-action-pad {
            display: grid;
            grid-template-columns: repeat(2, 64px);
            gap: 8px;
          }

          .mobile-touch-btn {
            width: 52px;
            height: 52px;
            border-radius: 14px;
            border: 1px solid rgba(255,255,255,0.22);
            background: rgba(255,255,255,0.12);
            color: #fff;
            font-weight: 900;
            font-size: 18px;
            touch-action: none;
          }

          .mobile-action-btn {
            height: 50px;
            border-radius: 14px;
            border: 1px solid rgba(255,255,255,0.22);
            background: rgba(124,58,237,0.72);
            color: #fff;
            font-weight: 900;
            font-size: 13px;
            touch-action: none;
          }

          .mobile-attack-btn {
            grid-column: 1 / span 2;
            background: rgba(239,68,68,0.78);
          }

          @media (hover: hover) and (pointer: fine) {
            .mobile-touch-controls {
              display: none !important;
            }
          }
        `}</style>

        <div className="mobile-touch-controls">
          <div className="mobile-touch-pad">
            <div />
            <button
              className="mobile-touch-btn"
              onPointerDown={(e) => { e.preventDefault(); keysRef.current["ArrowUp"] = true; }}
              onPointerUp={(e) => { e.preventDefault(); keysRef.current["ArrowUp"] = false; }}
              onPointerCancel={(e) => { e.preventDefault(); keysRef.current["ArrowUp"] = false; }}
              onPointerLeave={(e) => { e.preventDefault(); keysRef.current["ArrowUp"] = false; }}
            >
              ▲
            </button>
            <div />

            <button
              className="mobile-touch-btn"
              onPointerDown={(e) => { e.preventDefault(); keysRef.current["ArrowLeft"] = true; }}
              onPointerUp={(e) => { e.preventDefault(); keysRef.current["ArrowLeft"] = false; }}
              onPointerCancel={(e) => { e.preventDefault(); keysRef.current["ArrowLeft"] = false; }}
              onPointerLeave={(e) => { e.preventDefault(); keysRef.current["ArrowLeft"] = false; }}
            >
              ◀
            </button>
            <div />
            <button
              className="mobile-touch-btn"
              onPointerDown={(e) => { e.preventDefault(); keysRef.current["ArrowRight"] = true; }}
              onPointerUp={(e) => { e.preventDefault(); keysRef.current["ArrowRight"] = false; }}
              onPointerCancel={(e) => { e.preventDefault(); keysRef.current["ArrowRight"] = false; }}
              onPointerLeave={(e) => { e.preventDefault(); keysRef.current["ArrowRight"] = false; }}
            >
              ▶
            </button>

            <div />
            <button
              className="mobile-touch-btn"
              onPointerDown={(e) => { e.preventDefault(); keysRef.current["ArrowDown"] = true; }}
              onPointerUp={(e) => { e.preventDefault(); keysRef.current["ArrowDown"] = false; }}
              onPointerCancel={(e) => { e.preventDefault(); keysRef.current["ArrowDown"] = false; }}
              onPointerLeave={(e) => { e.preventDefault(); keysRef.current["ArrowDown"] = false; }}
            >
              ▼
            </button>
            <div />
          </div>

          <div className="mobile-action-pad">
            <button
              className="mobile-action-btn mobile-attack-btn"
              onPointerDown={(e) => { e.preventDefault(); basicAttack(); }}
            >
              攻撃
            </button>

            <button className="mobile-action-btn" onPointerDown={(e) => { e.preventDefault(); useSkill(0); }}>S1</button>
            <button className="mobile-action-btn" onPointerDown={(e) => { e.preventDefault(); useSkill(1); }}>S2</button>
            <button className="mobile-action-btn" onPointerDown={(e) => { e.preventDefault(); useSkill(2); }}>S3</button>
            <button className="mobile-action-btn" onPointerDown={(e) => { e.preventDefault(); useSkill(3); }}>S4</button>
          </div>
        </div>
'@

# Insert after the small control hint under the canvas.
$pattern = '(?s)<div style=\{\{ color:\s*"#94a3b8",\s*fontSize:\s*11,\s*marginTop:\s*6\s*\}\}>.*?スキル:\s*1〜4.*?</div>'

$m = [regex]::Match($code, $pattern)
if ($m.Success) {
  $insertPos = $m.Index + $m.Length
  $code = $code.Substring(0, $insertPos) + "`r`n" + $mobile + $code.Substring($insertPos)
  Write-Host "Inserted mobile controls after canvas hint." -ForegroundColor Green
} else {
  Write-Host "Could not find canvas hint. Trying fallback insertion before right panel." -ForegroundColor Yellow

  $fallback = '<div ref={panelRef}'
  $idx = $code.IndexOf($fallback)
  if ($idx -ge 0) {
    $code = $code.Substring(0, $idx) + $mobile + "`r`n" + $code.Substring($idx)
    Write-Host "Inserted mobile controls before right panel." -ForegroundColor Green
  } else {
    throw "Could not find insertion point. No changes saved."
  }
}

Set-Content -Path $Path -Value $code -Encoding UTF8

Write-Host "Saved: $Path" -ForegroundColor Green
Write-Host ""
Write-Host "Check:"
Select-String -Path $Path -Pattern 'MOBILE_TOUCH_CONTROLS|mobile-touch-controls|mobile-action-btn' |
  ForEach-Object { "{0,5}: {1}" -f $_.LineNumber, $_.Line.Trim() } |
  Write-Host
if (!(Test-Path $Path)) { throw "File not found: $Path" }

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$bak = "$Path.bak6_$stamp"
Copy-Item $Path $bak -Force
Write-Host "Backup6: $bak" -ForegroundColor Green

