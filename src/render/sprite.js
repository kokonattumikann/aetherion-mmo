// render/sprite.js — プレイヤースプライト描画
import { DIR, CLASSES } from "../constants.js";

function drawPixel(ctx, x, y, s, color) { ctx.fillStyle = color; ctx.fillRect(x, y, s, s); }
export function classPalette(clsKey) {
  const base = CLASSES[clsKey] || CLASSES.warrior;
  const hair = clsKey === "mage" ? "#1f1147" : clsKey === "archer" ? "#0f2f14" : clsKey === "healer" ? "#4a3a10" : clsKey === "rogue" ? "#0b3440" : "#3b1d0c";
  const acc = clsKey === "mage" ? "#c4b5fd" : clsKey === "archer" ? "#bbf7d0" : clsKey === "healer" ? "#fde68a" : clsKey === "rogue" ? "#67e8f9" : "#fbbf24";
  return { skin: "#f2d6c7", hair, cloth: base.color, dark: "#0f172a", acc };
}
export function drawSprite12(ctx, x, y, px, dir, frame, pal) {
  const ox = x - (12 * px) / 2;
  const oy = y - (12 * px) / 2;
  const step = frame % 2 === 0 ? 0 : 1;

  for (let r = 1; r <= 4; r++) for (let c = 4; c <= 7; c++) drawPixel(ctx, ox + c * px, oy + r * px, px, pal.skin);
  for (let c = 3; c <= 8; c++) drawPixel(ctx, ox + c * px, oy + 0 * px, px, pal.hair);
  for (let c = 3; c <= 8; c++) drawPixel(ctx, ox + c * px, oy + 1 * px, px, pal.hair);
  for (let r = 5; r <= 8; r++) for (let c = 3; c <= 8; c++) drawPixel(ctx, ox + c * px, oy + r * px, px, pal.cloth);

  if (dir === DIR.UP) { drawPixel(ctx, ox + 2 * px, oy + 6 * px, px, pal.cloth); drawPixel(ctx, ox + 9 * px, oy + 6 * px, px, pal.cloth); }
  else if (dir === DIR.DOWN) { drawPixel(ctx, ox + 2 * px, oy + 7 * px, px, pal.cloth); drawPixel(ctx, ox + 9 * px, oy + 7 * px, px, pal.cloth); }
  else if (dir === DIR.LEFT) { drawPixel(ctx, ox + 2 * px, oy + 6 * px, px, pal.cloth); drawPixel(ctx, ox + 2 * px, oy + 7 * px, px, pal.cloth); }
  else { drawPixel(ctx, ox + 9 * px, oy + 6 * px, px, pal.cloth); drawPixel(ctx, ox + 9 * px, oy + 7 * px, px, pal.cloth); }

  drawPixel(ctx, ox + (4 + step) * px, oy + 9 * px, px, pal.dark);
  drawPixel(ctx, ox + (4 + step) * px, oy + 10 * px, px, pal.dark);
  drawPixel(ctx, ox + (7 - step) * px, oy + 9 * px, px, pal.dark);
  drawPixel(ctx, ox + (7 - step) * px, oy + 10 * px, px, pal.dark);

  if (dir === DIR.DOWN) { drawPixel(ctx, ox + 5 * px, oy + 3 * px, px, "#111827"); drawPixel(ctx, ox + 6 * px, oy + 3 * px, px, "#111827"); }
  else if (dir === DIR.LEFT) drawPixel(ctx, ox + 4 * px, oy + 3 * px, px, "#111827");
  else if (dir === DIR.RIGHT) drawPixel(ctx, ox + 7 * px, oy + 3 * px, px, "#111827");

  if (dir === DIR.UP) drawPixel(ctx, ox + 6 * px, oy + 5 * px, px, pal.acc);
  if (dir === DIR.DOWN) drawPixel(ctx, ox + 6 * px, oy + 8 * px, px, pal.acc);
  if (dir === DIR.LEFT) drawPixel(ctx, ox + 3 * px, oy + 7 * px, px, pal.acc);
  if (dir === DIR.RIGHT) drawPixel(ctx, ox + 8 * px, oy + 7 * px, px, pal.acc);
}

