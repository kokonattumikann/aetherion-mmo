// render/tile.js — タイル装飾描画
// タイルの見た目を変えたい場合はここを編集
import { TILE_TYPES, TILE, COLS, ROWS } from "../constants.js";

export function drawEnhancedTile(ctx, tt, sx, sy, r, c, tick, map) {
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
