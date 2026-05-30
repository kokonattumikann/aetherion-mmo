// ============================================================
// render/monsters.js — モンスター描画
// ※ 複数バージョンあったものを最終版1つに統一
// ============================================================

/**
 * モンスターの本体とHPバーを描画する
 */
export function drawMonster(ctx, m, x, y, sz, tick) {
  if (!m || !m.alive) return;

  const fam  = m.family || "slime";
  const body = m.hurt > 0 ? "#ffffff" : (m.color || "#4ade80");

  // ボブ（上下浮遊アニメ）
  const phase = typeof m.id === "number"
    ? m.id
    : String(m.id || "").split("").reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const yy = y + Math.sin(tick * 0.08 + phase) * 1.5;

  ctx.save();
  ctx.lineWidth    = 2;
  ctx.strokeStyle  = "rgba(0,0,0,0.55)";
  ctx.fillStyle    = body;

  switch (fam) {
    case "slime":
      ctx.beginPath();
      ctx.ellipse(x, yy, sz * 0.42, sz * 0.30, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      // ハイライト
      ctx.fillStyle = "rgba(255,255,255,.38)";
      ctx.beginPath(); ctx.arc(x - sz * 0.12, yy - sz * 0.09, sz * 0.08, 0, Math.PI * 2); ctx.fill();
      // 目
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(x - sz * 0.14, yy - sz * 0.01, 5, 5);
      ctx.fillRect(x + sz * 0.10, yy - sz * 0.01, 5, 5);
      break;

    case "goblin":
      ctx.beginPath(); ctx.arc(x, yy, sz * 0.31, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 耳
      ctx.beginPath(); ctx.moveTo(x - sz * 0.28, yy); ctx.lineTo(x - sz * 0.52, yy - sz * 0.20); ctx.lineTo(x - sz * 0.30, yy + sz * 0.14); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + sz * 0.28, yy); ctx.lineTo(x + sz * 0.52, yy - sz * 0.20); ctx.lineTo(x + sz * 0.30, yy + sz * 0.14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#111827";
      ctx.fillRect(x - sz * 0.12, yy - sz * 0.05, 5, 5);
      ctx.fillRect(x + sz * 0.06, yy - sz * 0.05, 5, 5);
      ctx.fillStyle = "#7f1d1d";
      ctx.fillRect(x - sz * 0.11, yy + sz * 0.13, sz * 0.22, 3);
      break;

    case "skeleton":
      ctx.fillStyle = "#e5e7eb";
      ctx.beginPath(); ctx.arc(x, yy - sz * 0.12, sz * 0.26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, yy + sz * 0.08); ctx.lineTo(x, yy + sz * 0.42);
      ctx.moveTo(x - sz * 0.18, yy + sz * 0.20); ctx.lineTo(x + sz * 0.18, yy + sz * 0.20);
      ctx.moveTo(x - sz * 0.14, yy + sz * 0.32); ctx.lineTo(x + sz * 0.14, yy + sz * 0.32);
      ctx.stroke();
      ctx.fillStyle = "#111827";
      ctx.fillRect(x - sz * 0.10, yy - sz * 0.16, 5, 5);
      ctx.fillRect(x + sz * 0.06, yy - sz * 0.16, 5, 5);
      break;

    case "ogre":
      ctx.fillRect(x - sz * 0.30, yy - sz * 0.22, sz * 0.60, sz * 0.66);
      ctx.strokeRect(x - sz * 0.30, yy - sz * 0.22, sz * 0.60, sz * 0.66);
      // 角
      ctx.fillStyle = "#fde68a";
      ctx.beginPath(); ctx.moveTo(x - sz * 0.18, yy - sz * 0.22); ctx.lineTo(x - sz * 0.34, yy - sz * 0.48); ctx.lineTo(x - sz * 0.04, yy - sz * 0.24); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + sz * 0.18, yy - sz * 0.22); ctx.lineTo(x + sz * 0.34, yy - sz * 0.48); ctx.lineTo(x + sz * 0.04, yy - sz * 0.24); ctx.fill();
      ctx.fillStyle = "#111827";
      ctx.fillRect(x - sz * 0.10, yy + sz * 0.02, 5, 5);
      ctx.fillRect(x + sz * 0.06, yy + sz * 0.02, 5, 5);
      break;

    default: // dragon & others
      ctx.beginPath(); ctx.ellipse(x, yy, sz * 0.36, sz * 0.44, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 翼
      ctx.fillStyle = "rgba(239,68,68,.58)";
      ctx.beginPath(); ctx.moveTo(x - sz * 0.08, yy); ctx.lineTo(x - sz * 0.60, yy - sz * 0.28); ctx.lineTo(x - sz * 0.36, yy + sz * 0.20); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + sz * 0.08, yy); ctx.lineTo(x + sz * 0.60, yy - sz * 0.28); ctx.lineTo(x + sz * 0.36, yy + sz * 0.20); ctx.fill();
      break;
  }

  // HPバー
  const bw  = Math.max(18, sz * 0.9);
  const bh  = 5;
  const pct = Math.max(0, Math.min(1, (m.hp || 0) / (m.maxHp || 1)));
  ctx.fillStyle = "rgba(0,0,0,.65)";
  ctx.fillRect(x - bw / 2, y - sz * 0.70, bw, bh);
  ctx.fillStyle = pct > 0.5 ? "#4ade80" : pct > 0.25 ? "#fbbf24" : "#ef4444";
  ctx.fillRect(x - bw / 2, y - sz * 0.70, bw * pct, bh);

  ctx.restore();
}

/**
 * ドラゴンの顔（角・目・口）をオーバーレイ描画
 */
export function drawDragonFace(ctx, x, y, sz) {
  ctx.save();
  // 角
  ctx.fillStyle = "#fde68a";
  ctx.beginPath(); ctx.moveTo(x - sz * 0.16, y - sz * 0.22); ctx.lineTo(x - sz * 0.30, y - sz * 0.48); ctx.lineTo(x - sz * 0.03, y - sz * 0.27); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + sz * 0.16, y - sz * 0.22); ctx.lineTo(x + sz * 0.30, y - sz * 0.48); ctx.lineTo(x + sz * 0.03, y - sz * 0.27); ctx.fill();
  // 目
  ctx.fillStyle = "#111827";
  ctx.fillRect(x - sz * 0.13, y - sz * 0.09, Math.max(4, sz * 0.08), Math.max(4, sz * 0.08));
  ctx.fillRect(x + sz * 0.05, y - sz * 0.09, Math.max(4, sz * 0.08), Math.max(4, sz * 0.08));
  // 口
  ctx.fillStyle = "#7f1d1d";
  ctx.fillRect(x - sz * 0.12, y + sz * 0.12, sz * 0.24, Math.max(3, sz * 0.05));
  // 歯
  ctx.fillStyle = "#fff7ed";
  ctx.fillRect(x - sz * 0.08, y + sz * 0.12, 3, 4);
  ctx.fillRect(x + sz * 0.05, y + sz * 0.12, 3, 4);
  ctx.restore();
}
