// utils/helpers.js — ユーティリティ関数
import { TILE, COLS, ROWS, PASS_BLOCK, TILE_COLORS, TILE_TYPES, DIR } from "../constants.js";
export let _uid = 0;
export const uid       = () => ++_uid;
export const randInt   = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
export const clamp     = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist      = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const safeNum   = (v, def = 0) => { const n = Number(v); return Number.isFinite(n) ? n : def; };
export function tileAt(map, x, y) {
  const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return { valid: false, t: -1, c, r };
  return { valid: true, t: map[r][c], c, r };
}
export const isPassableTile       = (t) => !PASS_BLOCK.has(t);
export const isProjectilePassable = (t) => isPassableTile(t) || t === TILE_TYPES.WATER;
export function dirVec(dir) {
  if (dir === DIR.UP)    return { x:  0, y: -1 };
  if (dir === DIR.RIGHT) return { x:  1, y:  0 };
  if (dir === DIR.DOWN)  return { x:  0, y:  1 };
  return { x: -1, y: 0 };
}
export function tileColor(tt, r, c) {
  const arr = TILE_COLORS[tt] || ["#000"];
  return arr[(r * 7 + c * 13) % arr.length];
}
