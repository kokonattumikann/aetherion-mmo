// render/monster.js — モンスター描画
// モンスターの見た目を変えたい → ここを編集
// family: slime / goblin / skeleton / ogre / dragon / metal_slime
import { DIR } from "../constants.js";

export function drawMonster(ctx, m, x, y, sz, tick) {
  if (!m || !m.alive) return;
  const fam = m.family || "slime";
  const phase = typeof m.id === "number" ? m.id : String(m.id || "").split("").reduce((a,ch)=>a+ch.charCodeAt(0),0);
  const yy = y + Math.sin(tick * 0.08 + phase) * 1.5;
  const body = m.hurt > 0 ? "#ffffff" : (m.color || "#4ade80");
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.fillStyle = body;
  if (fam === "slime") {
    ctx.beginPath(); ctx.ellipse(x, yy, sz*.42, sz*.30, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.38)"; ctx.beginPath(); ctx.arc(x-sz*.12, yy-sz*.09, sz*.08, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#0f172a"; ctx.fillRect(x-sz*.14, yy-sz*.01, 5, 5); ctx.fillRect(x+sz*.10, yy-sz*.01, 5, 5);
  } else if (fam === "goblin") {
    ctx.beginPath(); ctx.arc(x, yy, sz*.31, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x-sz*.28,yy); ctx.lineTo(x-sz*.52,yy-sz*.20); ctx.lineTo(x-sz*.30,yy+sz*.14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+sz*.28,yy); ctx.lineTo(x+sz*.52,yy-sz*.20); ctx.lineTo(x+sz*.30,yy+sz*.14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#111827"; ctx.fillRect(x-sz*.12,yy-sz*.05,5,5); ctx.fillRect(x+sz*.06,yy-sz*.05,5,5);
    ctx.fillStyle = "#7f1d1d"; ctx.fillRect(x-sz*.11,yy+sz*.13,sz*.22,3);
  } else if (fam === "skeleton") {
    ctx.fillStyle = "#e5e7eb"; ctx.beginPath(); ctx.arc(x, yy-sz*.12, sz*.26, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x,yy+sz*.08); ctx.lineTo(x,yy+sz*.42); ctx.moveTo(x-sz*.18,yy+sz*.20); ctx.lineTo(x+sz*.18,yy+sz*.20); ctx.moveTo(x-sz*.14,yy+sz*.32); ctx.lineTo(x+sz*.14,yy+sz*.32); ctx.stroke();
    ctx.fillStyle = "#111827"; ctx.fillRect(x-sz*.10,yy-sz*.16,5,5); ctx.fillRect(x+sz*.06,yy-sz*.16,5,5);
  } else if (fam === "ogre") {
    ctx.fillRect(x-sz*.30, yy-sz*.22, sz*.60, sz*.66); ctx.strokeRect(x-sz*.30, yy-sz*.22, sz*.60, sz*.66);
    ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.moveTo(x-sz*.18,yy-sz*.22); ctx.lineTo(x-sz*.34,yy-sz*.48); ctx.lineTo(x-sz*.04,yy-sz*.24); ctx.fill(); ctx.beginPath(); ctx.moveTo(x+sz*.18,yy-sz*.22); ctx.lineTo(x+sz*.34,yy-sz*.48); ctx.lineTo(x+sz*.04,yy-sz*.24); ctx.fill();
    ctx.fillStyle = "#111827"; ctx.fillRect(x-sz*.10,yy+sz*.02,5,5); ctx.fillRect(x+sz*.06,yy+sz*.02,5,5);
  } else {
    ctx.beginPath(); ctx.ellipse(x, yy, sz*.36, sz*.44, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(239,68,68,.58)"; ctx.beginPath(); ctx.moveTo(x-sz*.08,yy); ctx.lineTo(x-sz*.60,yy-sz*.28); ctx.lineTo(x-sz*.36,yy+sz*.20); ctx.fill(); ctx.beginPath(); ctx.moveTo(x+sz*.08,yy); ctx.lineTo(x+sz*.60,yy-sz*.28); ctx.lineTo(x+sz*.36,yy+sz*.20); ctx.fill();
  }
  const bw=Math.max(18,sz*.9), bh=5, pct=Math.max(0,Math.min(1,(m.hp||0)/(m.maxHp||1)));
  ctx.fillStyle="rgba(0,0,0,.65)"; ctx.fillRect(x-bw/2,y-sz*.70,bw,bh);
  ctx.fillStyle=pct>.5?"#4ade80":pct>.25?"#fbbf24":"#ef4444"; ctx.fillRect(x-bw/2,y-sz*.70,bw*pct,bh);
  ctx.restore();
}


function drawFacingArrow(ctx, x, y, dir, color = "#60a5fa") {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = "rgba(0,0,0,0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (dir === DIR.UP) { ctx.moveTo(x, y - 8); ctx.lineTo(x - 6, y + 5); ctx.lineTo(x + 6, y + 5); }
  else if (dir === DIR.DOWN) { ctx.moveTo(x, y + 8); ctx.lineTo(x - 6, y - 5); ctx.lineTo(x + 6, y - 5); }
  else if (dir === DIR.LEFT) { ctx.moveTo(x - 8, y); ctx.lineTo(x + 5, y - 6); ctx.lineTo(x + 5, y + 6); }
  else { ctx.moveTo(x + 8, y); ctx.lineTo(x - 5, y - 6); ctx.lineTo(x - 5, y + 6); }
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

export function drawDragonFace(ctx, x, y, sz) {
  ctx.save();
  // horns
  ctx.fillStyle = "#fde68a";
  ctx.beginPath(); ctx.moveTo(x - sz*.16, y - sz*.22); ctx.lineTo(x - sz*.30, y - sz*.48); ctx.lineTo(x - sz*.03, y - sz*.27); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + sz*.16, y - sz*.22); ctx.lineTo(x + sz*.30, y - sz*.48); ctx.lineTo(x + sz*.03, y - sz*.27); ctx.fill();
  // eyes
  ctx.fillStyle = "#111827";
  ctx.fillRect(x - sz*.13, y - sz*.09, Math.max(4, sz*.08), Math.max(4, sz*.08));
  ctx.fillRect(x + sz*.05, y - sz*.09, Math.max(4, sz*.08), Math.max(4, sz*.08));
  // mouth
  ctx.fillStyle = "#7f1d1d";
  ctx.fillRect(x - sz*.12, y + sz*.12, sz*.24, Math.max(3, sz*.05));
  // small teeth
  ctx.fillStyle = "#fff7ed";
  ctx.fillRect(x - sz*.08, y + sz*.12, 3, 4);
  ctx.fillRect(x + sz*.05, y + sz*.12, 3, 4);
  ctx.restore();
}

