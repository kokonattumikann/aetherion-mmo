
# fix5.ps1
# Visual upgrade patch for App.jsx

$Path = "C:\Users\kakik\aetherion-mmo\src\App.jsx"
if (!(Test-Path $Path)) { throw "File not found: $Path" }

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$bak = "$Path.bak5_$stamp"
Copy-Item $Path $bak -Force
Write-Host "Backup5: $bak" -ForegroundColor Green

$code = Get-Content $Path -Raw -Encoding UTF8

# ------------------------------------------------------------
# 1) Make dungeon colors easier to distinguish
# ------------------------------------------------------------
$code = [regex]::Replace(
  $code,
  '\[TILE_TYPES\.DUNGEON_WALL\]\s*:\s*\[[^\]]+\]',
  '[TILE_TYPES.DUNGEON_WALL]: ["#070a12", "#0b1020", "#111827"]'
)

$code = [regex]::Replace(
  $code,
  '\[TILE_TYPES\.DUNGEON_FLOOR\]\s*:\s*\[[^\]]+\]',
  '[TILE_TYPES.DUNGEON_FLOOR]: ["#334155", "#3f4f63", "#475569"]'
)

$code = [regex]::Replace(
  $code,
  '\[TILE_TYPES\.DUNGEON_ENTRANCE\]\s*:\s*\[[^\]]+\]',
  '[TILE_TYPES.DUNGEON_ENTRANCE]: ["#18113a", "#231650", "#31206b"]'
)

Write-Host "Patched dungeon tile colors" -ForegroundColor Green

# ------------------------------------------------------------
# 2) Insert helper drawing functions before BarUI or btnStyle
# ------------------------------------------------------------
if ($code -notmatch 'function\s+drawEnhancedTile\s*\(') {
$helpers = @'
function drawEnhancedTile(ctx, tt, sx, sy, r, c, tick, map) {
  // Grass detail
  if (tt === TILE_TYPES.GRASS) {
    if ((r * 11 + c * 7) % 3 === 0) {
      ctx.fillStyle = "rgba(190,255,190,0.08)";
      ctx.fillRect(sx + 6, sy + 9, 2, 7);
      ctx.fillRect(sx + 10, sy + 7, 2, 9);
      ctx.fillRect(sx + 26, sy + 24, 2, 8);
    }
    if ((r * 17 + c * 13) % 9 === 0) {
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.fillRect(sx + 18, sy + 18, 6, 3);
    }
  }

  // Road detail
  if (tt === TILE_TYPES.ROAD) {
    ctx.fillStyle = "rgba(100,70,30,0.16)";
    if ((r + c) % 2 === 0) ctx.fillRect(sx + 4, sy + 13, 32, 2);
    if ((r * 3 + c) % 4 === 0) {
      ctx.fillRect(sx + 8, sy + 26, 4, 3);
      ctx.fillRect(sx + 26, sy + 8, 3, 3);
    }
  }

  // Town floor / shop floor
  if (tt === TILE_TYPES.TOWN || tt === TILE_TYPES.FLOOR) {
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 20);
    ctx.lineTo(sx + TILE, sy + 20);
    ctx.moveTo(sx + 20, sy);
    ctx.lineTo(sx + 20, sy + TILE);
    ctx.stroke();
  }

  // Shop / building wall
  if (tt === TILE_TYPES.WALL) {
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(sx + 4, sy + 4, TILE - 8, 5);
    ctx.fillStyle = "rgba(0,0,0,0.20)";
    ctx.fillRect(sx + 4, sy + TILE - 8, TILE - 8, 4);
  }

  // Door highlight
  if (tt === TILE_TYPES.DOOR) {
    ctx.fillStyle = "rgba(255,220,120,0.30)";
    ctx.fillRect(sx + 8, sy + 6, TILE - 16, TILE - 12);
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(sx + TILE / 2 + 6, sy + TILE / 2, 3, 3);
  }

  // Water detail
  if (tt === TILE_TYPES.WATER) {
    const w1 = Math.sin(tick * 0.05 + r + c) * 3;
    const w2 = Math.cos(tick * 0.04 + r * 2 + c) * 2;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(sx + 4 + w1, sy + 12, TILE - 10, 2);
    ctx.fillRect(sx + 8 - w2, sy + 29, TILE - 16, 2);
  }

  // Dungeon wall
  if (tt === TILE_TYPES.DUNGEON_WALL) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(sx, sy + TILE - 8, TILE, 8);

    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx + 6, sy + 10);
    ctx.lineTo(sx + 18, sy + 12);
    ctx.moveTo(sx + 22, sy + 25);
    ctx.lineTo(sx + 34, sy + 21);
    ctx.stroke();

    // Edge highlight if next to floor
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    for (const d of dirs) {
      const nr = r + d[1];
      const nc = c + d[0];
      if (nr >= 0 && nc >= 0 && nr < ROWS && nc < COLS && map[nr][nc] === TILE_TYPES.DUNGEON_FLOOR) {
        ctx.strokeStyle = "rgba(148,163,184,0.25)";
        ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
        break;
      }
    }
  }

  // Dungeon floor
  if (tt === TILE_TYPES.DUNGEON_FLOOR) {
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 20);
    ctx.lineTo(sx + TILE, sy + 20);
    ctx.moveTo(sx + 20, sy);
    ctx.lineTo(sx + 20, sy + TILE);
    ctx.stroke();

    if ((r * 19 + c * 5) % 6 === 0) {
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(sx + 10, sy + 12, 5, 3);
    }
  }

  // Dungeon entrance: glowing portal marker
  if (tt === TILE_TYPES.DUNGEON_ENTRANCE) {
    const pulse = 0.5 + 0.5 * Math.sin(tick * 0.08);
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.beginPath();
    ctx.arc(sx + TILE / 2, sy + TILE / 2, TILE / 2 - 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(167,139,250," + (0.45 + pulse * 0.35) + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx + TILE / 2, sy + TILE / 2, 12 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.90)";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("DGN", sx + TILE / 2, sy + TILE / 2 - 4);
    ctx.fillText("v", sx + TILE / 2, sy + TILE / 2 + 9);
  }
}

function drawMonsterSprite(ctx, m, x, y, sz, tick) {
  const bob = Math.sin(tick * 0.08 + m.id) * 2;
  const cx = x;
  const cy = y - sz * 0.08 + bob;
  const fam = m.family || "slime";

  ctx.save();

  if (fam === "slime") {
    ctx.fillStyle = m.hurt > 0 ? "#ffffff" : m.color;
    ctx.beginPath();
    ctx.ellipse(cx, cy + sz * 0.08, sz * 0.38, sz * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.arc(cx - sz * 0.12, cy - sz * 0.05, sz * 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(cx - sz * 0.12, cy + sz * 0.04, sz * 0.035, 0, Math.PI * 2);
    ctx.arc(cx + sz * 0.12, cy + sz * 0.04, sz * 0.035, 0, Math.PI * 2);
    ctx.fill();
  } else if (fam === "goblin") {
    ctx.fillStyle = m.hurt > 0 ? "#ffffff" : m.color;

    // ears
    ctx.beginPath();
    ctx.moveTo(cx - sz * 0.34, cy - sz * 0.05);
    ctx.lineTo(cx - sz * 0.55, cy - sz * 0.20);
    ctx.lineTo(cx - sz * 0.33, cy + sz * 0.10);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + sz * 0.34, cy - sz * 0.05);
    ctx.lineTo(cx + sz * 0.55, cy - sz * 0.20);
    ctx.lineTo(cx + sz * 0.33, cy + sz * 0.10);
    ctx.fill();

    // head
    ctx.beginPath();
    ctx.arc(cx, cy, sz * 0.32, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#111827";
    ctx.fillRect(cx - sz * 0.14, cy - sz * 0.04, sz * 0.07, sz * 0.07);
    ctx.fillRect(cx + sz * 0.08, cy - sz * 0.04, sz * 0.07, sz * 0.07);

    ctx.fillStyle = "#7f1d1d";
    ctx.fillRect(cx - sz * 0.12, cy + sz * 0.13, sz * 0.24, sz * 0.04);
  } else if (fam === "skeleton") {
    ctx.fillStyle = m.hurt > 0 ? "#ffffff" : "#e5e7eb";
    ctx.beginPath();
    ctx.arc(cx, cy - sz * 0.10, sz * 0.26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(cx - sz * 0.09, cy - sz * 0.12, sz * 0.05, 0, Math.PI * 2);
    ctx.arc(cx + sz * 0.09, cy - sz * 0.12, sz * 0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e5e7eb";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy + sz * 0.10);
    ctx.lineTo(cx, cy + sz * 0.42);
    ctx.moveTo(cx - sz * 0.18, cy + sz * 0.20);
    ctx.lineTo(cx + sz * 0.18, cy + sz * 0.20);
    ctx.moveTo(cx - sz * 0.15, cy + sz * 0.32);
    ctx.lineTo(cx + sz * 0.15, cy + sz * 0.32);
    ctx.stroke();
  } else if (fam === "ogre") {
    ctx.fillStyle = m.hurt > 0 ? "#ffffff" : m.color;

    // body
    ctx.beginPath();
    ctx.roundRect(cx - sz * 0.28, cy - sz * 0.15, sz * 0.56, sz * 0.62, 8);
    ctx.fill();

    // horns
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.moveTo(cx - sz * 0.20, cy - sz * 0.18);
    ctx.lineTo(cx - sz * 0.32, cy - sz * 0.42);
    ctx.lineTo(cx - sz * 0.08, cy - sz * 0.22);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + sz * 0.20, cy - sz * 0.18);
    ctx.lineTo(cx + sz * 0.32, cy - sz * 0.42);
    ctx.lineTo(cx + sz * 0.08, cy - sz * 0.22);
    ctx.fill();

    ctx.fillStyle = "#111827";
    ctx.fillRect(cx - sz * 0.11, cy + sz * 0.02, sz * 0.07, sz * 0.06);
    ctx.fillRect(cx + sz * 0.04, cy + sz * 0.02, sz * 0.07, sz * 0.06);
  } else {
    // dragon / fallback
    ctx.fillStyle = m.hurt > 0 ? "#ffffff" : m.color;

    // wings
    ctx.fillStyle = "rgba(239,68,68,0.55)";
    ctx.beginPath();
    ctx.moveTo(cx - sz * 0.10, cy);
    ctx.lineTo(cx - sz * 0.55, cy - sz * 0.28);
    ctx.lineTo(cx - sz * 0.34, cy + sz * 0.18);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + sz * 0.10, cy);
    ctx.lineTo(cx + sz * 0.55, cy - sz * 0.28);
    ctx.lineTo(cx + sz * 0.34, cy + sz * 0.18);
    ctx.fill();

    ctx.fillStyle = m.hurt > 0 ? "#ffffff" : m.color;
    ctx.beginPath();
    ctx.ellipse(cx, cy, sz * 0.32, sz * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(cx - sz * 0.10, cy - sz * 0.10, sz * 0.04, 0, Math.PI * 2);
    ctx.arc(cx + sz * 0.10, cy - sz * 0.10, sz * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

'@

  if ($code -match 'function\s+BarUI\s*\(') {
    $code = [regex]::Replace($code, '(?s)\nfunction\s+BarUI\s*\(', "`n$helpers`nfunction BarUI(", 1)
    Write-Host "Inserted visual helper functions before BarUI" -ForegroundColor Green
  } elseif ($code -match 'function\s+btnStyle\s*\(') {
    $code = [regex]::Replace($code, '(?s)\nfunction\s+btnStyle\s*\(', "`n$helpers`nfunction btnStyle(", 1)
    Write-Host "Inserted visual helper functions before btnStyle" -ForegroundColor Green
  } else {
    Write-Host "Could not find BarUI or btnStyle. Helpers not inserted." -ForegroundColor Yellow
  }
} else {
  Write-Host "Visual helper functions already exist" -ForegroundColor Green
}

# ------------------------------------------------------------
# 3) Call enhanced tile renderer after base tile fill
# ------------------------------------------------------------
if ($code -notmatch 'VFX_ENHANCED_TILES') {
  $needle = 'ctx.fillRect(sx, sy, TILE, TILE);'
  $pos = $code.IndexOf($needle)
  if ($pos -ge 0) {
    $insert = $needle + "`r`n      // VFX_ENHANCED_TILES`r`n      drawEnhancedTile(ctx, tt, sx, sy, r, c, s.tick, s.map);"
    $code = $code.Substring(0, $pos) + $insert + $code.Substring($pos + $needle.Length)
    Write-Host "Inserted enhanced tile drawing call" -ForegroundColor Green
  } else {
    Write-Host "Could not find tile fillRect line" -ForegroundColor Yellow
  }
} else {
  Write-Host "Enhanced tile drawing call already exists" -ForegroundColor Green
}

# ------------------------------------------------------------
# 4) Replace monster emoji drawing with procedural sprite
# ------------------------------------------------------------
if ($code -notmatch 'VFX_MONSTER_SPRITE') {
  $patternIcon = 'ctx\.fillText\(m\.icon,\s*x,\s*y\s*\+\s*bob\s*-\s*sz\s*\*\s*0\.08\);'
  if ([regex]::IsMatch($code, $patternIcon)) {
    $code = [regex]::Replace(
      $code,
      $patternIcon,
      '// VFX_MONSTER_SPRITE' + "`r`n    drawMonsterSprite(ctx, m, x, y + bob, sz, s.tick);",
      1
    )
    Write-Host "Replaced monster icon with procedural sprite" -ForegroundColor Green
  } else {
    Write-Host "Could not find monster icon draw line" -ForegroundColor Yellow
  }
} else {
  Write-Host "Monster sprite replacement already exists" -ForegroundColor Green
}

Set-Content -Path $Path -Value $code -Encoding UTF8

Write-Host ""
Write-Host "Done." -ForegroundColor Green
Write-Host "Backup saved at: $bak"
Write-Host ""
Write-Host "Check lines:"
Select-String -Path $Path -Pattern 'drawEnhancedTile|drawMonsterSprite|VFX_ENHANCED_TILES|VFX_MONSTER_SPRITE|DUNGEON_WALL|DUNGEON_FLOOR' |
  ForEach-Object { "{0,5}: {1}" -f $_.LineNumber, $_.Line.Trim() } |
  Write-Host
