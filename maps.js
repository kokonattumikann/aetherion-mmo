// ============================================================
// utils/maps.js — マップ生成
// ============================================================

import { TILE_TYPES, COLS, ROWS } from "./constants.js";
import { uid } from "./helpers.js";

export function generateFieldMap() {
  const map = Array.from({ length: ROWS }, () => Array(COLS).fill(TILE_TYPES.GRASS));

  // 川
  for (let r = 0; r < ROWS; r++) {
    map[r][8] = TILE_TYPES.WATER;
    map[r][9] = TILE_TYPES.WATER;
  }

  // 山岳
  for (let c = 20; c < 26; c++)
    for (let r = 2; r < 10; r++)
      map[r][c] = TILE_TYPES.MOUNTAIN;

  // 森
  for (let c = 2; c < 7; c++)
    for (let r = 12; r < 18; r++)
      map[r][c] = TILE_TYPES.FOREST;

  // 砂地
  for (let c = 12; c < 18; c++)
    for (let r = 16; r < 22; r++)
      map[r][c] = TILE_TYPES.SAND;

  // 道路
  for (let c = 0; c < COLS; c++) map[10][c] = TILE_TYPES.ROAD;
  for (let r = 0; r < ROWS; r++) map[r][14] = TILE_TYPES.ROAD;

  // 町
  for (let c = 10; c <= 17; c++)
    for (let r = 6; r <= 13; r++)
      map[r][c] = TILE_TYPES.TOWN;

  // 広場
  for (let c = 12; c <= 15; c++)
    for (let r = 9; r <= 11; r++)
      map[r][c] = TILE_TYPES.ROAD;

  // ショップ建物（南側に入口）
  const sx0 = 12, sx1 = 15, sy0 = 7, sy1 = 10;
  for (let r = sy0; r <= sy1; r++) {
    for (let c = sx0; c <= sx1; c++) {
      const border = r === sy0 || r === sy1 || c === sx0 || c === sx1;
      map[r][c] = border ? TILE_TYPES.WALL : TILE_TYPES.FLOOR;
    }
  }
  const doorC = Math.floor((sx0 + sx1) / 2);
  map[sy1][doorC]     = TILE_TYPES.DOOR;
  map[sy1 + 1][doorC] = TILE_TYPES.ROAD;

  // ダンジョン入口
  map[18][24] = TILE_TYPES.DUNGEON_ENTRANCE;
  map[19][24] = TILE_TYPES.DUNGEON_ENTRANCE;

  return map;
}

export function generateDungeonMap(seed = uid()) {
  let s = seed;
  const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const ri  = (a, b) => Math.floor(rnd() * (b - a + 1)) + a;

  const map = Array.from({ length: ROWS }, () => Array(COLS).fill(TILE_TYPES.DUNGEON_WALL));
  const rooms = [];

  // ランダムな部屋を7つ生成
  for (let i = 0; i < 7; i++) {
    const w = 4 + Math.floor(rnd() * 6);
    const h = 4 + Math.floor(rnd() * 5);
    const x = 1 + Math.floor(rnd() * (COLS - w - 2));
    const y = 1 + Math.floor(rnd() * (ROWS - h - 2));
    rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
    for (let r = y; r < y + h; r++)
      for (let c = x; c < x + w; c++)
        map[r][c] = TILE_TYPES.DUNGEON_FLOOR;
  }

  // 部屋を廊下で繋ぐ
  rooms.sort((a, b) => a.cx - b.cx);
  for (let i = 0; i < rooms.length - 1; i++) {
    const a = rooms[i], b = rooms[i + 1];
    for (let c = Math.min(a.cx, b.cx); c <= Math.max(a.cx, b.cx); c++) map[a.cy][c] = TILE_TYPES.DUNGEON_FLOOR;
    for (let r = Math.min(a.cy, b.cy); r <= Math.max(a.cy, b.cy); r++) map[r][b.cx] = TILE_TYPES.DUNGEON_FLOOR;
  }

  const entry = rooms[0]                || { cx: 2, cy: 2 };
  const boss  = rooms[rooms.length - 1] || { cx: COLS - 3, cy: ROWS - 3 };
  map[entry.cy][entry.cx] = TILE_TYPES.STAIRS_UP;
  map[boss.cy][boss.cx]   = TILE_TYPES.STAIRS_DOWN;

  return {
    map,
    entry: { x: entry.cx, y: entry.cy },
    exit:  { x: boss.cx,  y: boss.cy  },
  };
}
