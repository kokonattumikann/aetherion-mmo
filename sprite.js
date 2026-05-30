// ============================================================
// render/sprite.js — プレイヤースプライト描画
// ============================================================

import { DIR } from "./constants.js";
import { CLASSES } from "./classes.js";

function drawPixel(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, s, s);
}

export function classPalette(clsKey) {
  const base = CLASSES[clsKey] || CLASSES.warrior;
  const hair = {
    mage:   "#1f1147",
    archer: "#0f2f14",
    healer: "#4a3a10",
    rogue:  "#0b3440",
  }[clsKey] ?? "#3b1d0c";
  const acc = {
    mage:   "#c4b5fd",
    archer: "#bbf7d0",
    healer: "#fde68a",
    rogue:  "#67e8f9",
  }[clsKey] ?? "#fbbf24";
  return { skin: "#f2d6c7", hair, cloth: base.color, dark: "#0f172a", acc };
}

/**
 * 12×12 ピクセルスプライトを描画する
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x   中心X
 * @param {number} y   中心Y
 * @param {number} px  1ピクセルの大きさ
 * @param {number} dir 向き (DIR.*)
 * @param {number} frame アニメフレーム
 * @param {object} pal  カラーパレット
 */
export function drawSprite12(ctx, x, y, px, dir, frame, pal) {
  const ox   = x - (12 * px) / 2;
  const oy   = y - (12 * px) / 2;
  const step = frame % 2 === 0 ? 0 : 1;

  // 胴体（肌）
  for (let r = 1; r <= 4; r++)
    for (let c = 4; c <= 7; c++)
      drawPixel(ctx, ox + c * px, oy + r * px, px, pal.skin);

  // 頭・髪
  for (let c = 3; c <= 8; c++) drawPixel(ctx, ox + c * px, oy + 0 * px, px, pal.hair);
  for (let c = 3; c <= 8; c++) drawPixel(ctx, ox + c * px, oy + 1 * px, px, pal.hair);

  // 服
  for (let r = 5; r <= 8; r++)
    for (let c = 3; c <= 8; c++)
      drawPixel(ctx, ox + c * px, oy + r * px, px, pal.cloth);

  // 腕（向きによって位置変更）
  if      (dir === DIR.UP)    { drawPixel(ctx, ox + 2 * px, oy + 6 * px, px, pal.cloth); drawPixel(ctx, ox + 9 * px, oy + 6 * px, px, pal.cloth); }
  else if (dir === DIR.DOWN)  { drawPixel(ctx, ox + 2 * px, oy + 7 * px, px, pal.cloth); drawPixel(ctx, ox + 9 * px, oy + 7 * px, px, pal.cloth); }
  else if (dir === DIR.LEFT)  { drawPixel(ctx, ox + 2 * px, oy + 6 * px, px, pal.cloth); drawPixel(ctx, ox + 2 * px, oy + 7 * px, px, pal.cloth); }
  else                        { drawPixel(ctx, ox + 9 * px, oy + 6 * px, px, pal.cloth); drawPixel(ctx, ox + 9 * px, oy + 7 * px, px, pal.cloth); }

  // 足（歩行アニメ）
  drawPixel(ctx, ox + (4 + step) * px, oy + 9  * px, px, pal.dark);
  drawPixel(ctx, ox + (4 + step) * px, oy + 10 * px, px, pal.dark);
  drawPixel(ctx, ox + (7 - step) * px, oy + 9  * px, px, pal.dark);
  drawPixel(ctx, ox + (7 - step) * px, oy + 10 * px, px, pal.dark);

  // 目
  if      (dir === DIR.DOWN)  { drawPixel(ctx, ox + 5 * px, oy + 3 * px, px, "#111827"); drawPixel(ctx, ox + 6 * px, oy + 3 * px, px, "#111827"); }
  else if (dir === DIR.LEFT)  drawPixel(ctx, ox + 4 * px, oy + 3 * px, px, "#111827");
  else if (dir === DIR.RIGHT) drawPixel(ctx, ox + 7 * px, oy + 3 * px, px, "#111827");

  // アクセサリー（クラスカラー）
  if      (dir === DIR.UP)    drawPixel(ctx, ox + 6 * px, oy + 5  * px, px, pal.acc);
  else if (dir === DIR.DOWN)  drawPixel(ctx, ox + 6 * px, oy + 8  * px, px, pal.acc);
  else if (dir === DIR.LEFT)  drawPixel(ctx, ox + 3 * px, oy + 7  * px, px, pal.acc);
  else                        drawPixel(ctx, ox + 8 * px, oy + 7  * px, px, pal.acc);
}
