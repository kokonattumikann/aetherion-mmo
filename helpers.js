// ============================================================
// utils/helpers.js — 汎用ユーティリティ関数
// ============================================================

import { DIR, TILE, COLS, ROWS, PASS_BLOCK, TILE_COLORS, TILE_TYPES } from "./constants.js";

// ユニークID生成
let _uid = 0;
export const uid = () => ++_uid;

// 数値ユーティリティ
export const randInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
export const clamp   = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist    = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// 安全な数値変換（サーバーからのデータに使用）
export const safeNum = (v, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};

// タイル取得
export function tileAt(map, x, y) {
  const c = Math.floor(x / TILE);
  const r = Math.floor(y / TILE);
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return { valid: false, t: -1, c, r };
  return { valid: true, t: map[r][c], c, r };
}

// 通行可能判定
export function isPassableTile(t) {
  return !PASS_BLOCK.has(t);
}

// 投射物は水タイルを通過できる
export function isProjectilePassable(t) {
  return isPassableTile(t) || t === TILE_TYPES.WATER;
}

// 向きベクトル取得
export function dirVec(dir) {
  if (dir === DIR.UP)    return { x:  0, y: -1 };
  if (dir === DIR.RIGHT) return { x:  1, y:  0 };
  if (dir === DIR.DOWN)  return { x:  0, y:  1 };
  return                        { x: -1, y:  0 };
}

// タイルの表示色を取得（座標で微妙に変化させる）
export function tileColor(tt, r, c) {
  const arr = TILE_COLORS[tt] || ["#000"];
  return arr[(r * 7 + c * 13) % arr.length];
}
