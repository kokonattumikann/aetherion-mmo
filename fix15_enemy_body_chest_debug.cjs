// fix15_enemy_body_chest_debug.cjs
const fs=require('fs');
const appPath='C:/Users/kakik/aetherion-mmo/src/App.jsx';
if(!fs.existsSync(appPath)){console.error('App.jsx not found:',appPath);process.exit(1)}
let s=fs.readFileSync(appPath,'utf8');
const stamp=new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup=`${appPath}.bak_fix15_${stamp}`;
fs.writeFileSync(backup,s,'utf8');
console.log('Backup App.jsx:',backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);

// A) Guaranteed visible enemy body + HP helper.
if(!s.includes('function drawEnemyBodyAndHpFix15(')){
const helper=`
function drawEnemyBodyAndHpFix15(ctx, m, x, y, sz, tick) {
  if (!m || !m.alive) return;
  const fam = m.family || "slime";
  const body = m.hurt > 0 ? "#ffffff" : (m.color || "#4ade80");
  const yy = y + Math.sin(tick * 0.08 + String(m.id).length) * 1.5;
  ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = "rgba(0,0,0,0.55)"; ctx.fillStyle = body;
  if (fam === "slime") { ctx.beginPath(); ctx.ellipse(x, yy, sz*.42, sz*.30, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#0f172a"; ctx.fillRect(x-sz*.14, yy-sz*.04, 5, 5); ctx.fillRect(x+sz*.09, yy-sz*.04, 5, 5); }
  else if (fam === "goblin") { ctx.beginPath(); ctx.arc(x, yy, sz*.31, 0, Math.PI*2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x-sz*.28,yy); ctx.lineTo(x-sz*.50,yy-sz*.18); ctx.lineTo(x-sz*.30,yy+sz*.12); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x+sz*.28,yy); ctx.lineTo(x+sz*.50,yy-sz*.18); ctx.lineTo(x+sz*.30,yy+sz*.12); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#111827"; ctx.fillRect(x-sz*.12,yy-sz*.05,5,5); ctx.fillRect(x+sz*.06,yy-sz*.05,5,5); }
  else if (fam === "skeleton") { ctx.fillStyle = "#e5e7eb"; ctx.beginPath(); ctx.arc(x, yy-sz*.12, sz*.26, 0, Math.PI*2); ctx.fill(); ctx.stroke(); ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x,yy+sz*.08); ctx.lineTo(x,yy+sz*.42); ctx.moveTo(x-sz*.18,yy+sz*.20); ctx.lineTo(x+sz*.18,yy+sz*.20); ctx.stroke(); ctx.fillStyle = "#111827"; ctx.fillRect(x-sz*.10,yy-sz*.16,5,5); ctx.fillRect(x+sz*.06,yy-sz*.16,5,5); }
  else if (fam === "ogre") { ctx.fillRect(x-sz*.30, yy-sz*.22, sz*.60, sz*.66); ctx.strokeRect(x-sz*.30, yy-sz*.22, sz*.60, sz*.66); ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.moveTo(x-sz*.18,yy-sz*.22); ctx.lineTo(x-sz*.34,yy-sz*.46); ctx.lineTo(x-sz*.04,yy-sz*.24); ctx.fill(); ctx.beginPath(); ctx.moveTo(x+sz*.18,yy-sz*.22); ctx.lineTo(x+sz*.34,yy-sz*.46); ctx.lineTo(x+sz*.04,yy-sz*.24); ctx.fill(); }
  else { ctx.beginPath(); ctx.ellipse(x, yy, sz*.35, sz*.43, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(239,68,68,.55)"; ctx.beginPath(); ctx.moveTo(x-sz*.08,yy); ctx.lineTo(x-sz*.58,yy-sz*.26); ctx.lineTo(x-sz*.35,yy+sz*.20); ctx.fill(); ctx.beginPath(); ctx.moveTo(x+sz*.08,yy); ctx.lineTo(x+sz*.58,yy-sz*.26); ctx.lineTo(x+sz*.35,yy+sz*.20); ctx.fill(); }
  const bw = Math.max(18, sz * 0.9), bh = 5; const pct = Math.max(0, Math.min(1, (m.hp || 0) / (m.maxHp || 1)));
  ctx.fillStyle = "rgba(0,0,0,0.65)"; ctx.fillRect(x - bw/2, y - sz*.70, bw, bh); ctx.fillStyle = pct > .5 ? "#4ade80" : pct > .25 ? "#fbbf24" : "#ef4444"; ctx.fillRect(x - bw/2, y - sz*.70, bw*pct, bh);
  ctx.restore();
}
`;
let idx=s.indexOf('function BarUI('); if(idx>=0){s=s.slice(0,idx)+helper+'\n'+s.slice(idx);console.log('Inserted drawEnemyBodyAndHpFix15 helper.')} else console.log('BarUI anchor not found.');
}

// B) Insert body right after shadow. Try multiple anchors.
if(!s.includes('FIX15_ENEMY_BODY_AFTER_SHADOW')){
let inserted=false;
const anchors=[
  'ctx.ellipse(x, y + sz * 0.35, sz * 0.42, sz * 0.16, 0, 0, Math.PI * 2);\n    ctx.fill();',
  'ctx.ellipse(x, y + sz * 0.35, sz * 0.42, sz * 0.16, 0, 0, Math.PI * 2);\r\n    ctx.fill();'
];
for(const shadow of anchors){
  if(s.includes(shadow)){
    s=s.replace(shadow, shadow+'\n\n    // FIX15_ENEMY_BODY_AFTER_SHADOW\n    drawEnemyBodyAndHpFix15(ctx, m, x, y + bob - sz * 0.08, sz, s.tick);');
    inserted=true; break;
  }
}
if(!inserted){
  const hpAnchor='    // HP';
  const idx=s.indexOf(hpAnchor);
  if(idx>=0){s=s.slice(0,idx)+'    // FIX15_ENEMY_BODY_AFTER_SHADOW\n    drawEnemyBodyAndHpFix15(ctx, m, x, y + bob - sz * 0.08, sz, s.tick);\n\n'+s.slice(idx); inserted=true;}
}
console.log(inserted?'Inserted enemy body draw.':'Could not insert enemy body draw.');
}

// C) Clamp any old HP pct.
s=s.replace(/const hpPct = m\.hp \/ m\.maxHp;/g,'const hpPct = Math.max(0, Math.min(1, (m.hp || 0) / (m.maxHp || 1)));');

// D) Strong chest updater.
if(!s.includes('function updateChestsFix15(')){
const chest=`
function addItemToInventoryFix15(st, item, qty = 1) { if (!st || !item) return; const ex = st.inventory.find((i) => i.name === item.name); if (ex) ex.qty += qty; else st.inventory.push({ ...item, qty }); }
function updateChestsFix15() {
  const st = stateRef.current; if (!st || !st.player) return;
  const list = st.chests || st.field?.chests || [];
  if (!list.length) return;
  const p = st.player;
  list.forEach((ch) => {
    if (!ch || ch.opened) return;
    if (dist(p.x, p.y, ch.x, ch.y) < TILE * 1.15) {
      ch.opened = true;
      const online = wsRef.current && wsRef.current.readyState === WebSocket.OPEN && typeof syncChestOpen === "function";
      if (online) { syncChestOpen(ch); spawnFloatingText(st, ch.x, ch.y - 24, "CHEST!", "#ffd700"); spawnParticles(st, ch.x, ch.y, "#ffd700", 14); return; }
      if (ch.reward?.kind === "gold") { p.gold += ch.reward.gold || 0; spawnFloatingText(st, ch.x, ch.y - 24, "+" + (ch.reward.gold || 0) + "G", "#ffd700"); }
      else if (ch.reward?.kind === "item") { const item = ITEM_TYPES[ch.reward.itemIndex || 0] || ITEM_TYPES[0]; addItemToInventoryFix15(st, item, ch.reward.qty || 1); spawnFloatingText(st, ch.x, ch.y - 24, item.name + " GET", "#4ade80"); }
      else if (ch.reward?.item) { addItemToInventoryFix15(st, ch.reward.item, ch.reward.item.qty || 1); spawnFloatingText(st, ch.x, ch.y - 24, ch.reward.item.name + " GET", "#4ade80"); }
      spawnParticles(st, ch.x, ch.y, "#ffd700", 18); !mute && sfxRef.current?.play("coin");
    }
  });
}
`;
let idx=s.indexOf('function updateMonsters()'); if(idx>=0){s=s.slice(0,idx)+chest+'\n'+s.slice(idx);console.log('Inserted updateChestsFix15 helper.')} else console.log('updateMonsters anchor not found.');
}
if(!s.includes('updateChestsFix15();')){
let before=s;
s=s.replace('updateChestsV2();\n    updateMonsters();','updateChestsFix15();\n    updateChestsV2();\n    updateMonsters();');
s=s.replace('updateChests();\n    updateMonsters();','updateChestsFix15();\n    updateChests();\n    updateMonsters();');
s=s.replace('updateMonsters();\n    updateProjectiles();','updateChestsFix15();\n    updateMonsters();\n    updateProjectiles();');
console.log(s!==before?'Added updateChestsFix15 call.':'Could not insert updateChestsFix15 call.');
}

// E) Force chest render.
if(!s.includes('FIX15_CHEST_RENDER')){
const render=`
  // FIX15_CHEST_RENDER
  const chestListFix15 = s.chests || s.field?.chests || [];
  if (chestListFix15.length) {
    chestListFix15.forEach((ch) => {
      const x = ch.x - cam.x, y = ch.y - cam.y;
      if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
      ctx.fillStyle = "rgba(0,0,0,0.30)"; ctx.beginPath(); ctx.ellipse(x, y + 13, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ch.opened ? "#6b7280" : "#b45309"; ctx.fillRect(x - 14, y - 8, 28, 20);
      ctx.fillStyle = ch.opened ? "#9ca3af" : "#f59e0b"; ctx.fillRect(x - 14, y - 13, 28, 8);
      ctx.strokeStyle = "rgba(0,0,0,0.55)"; ctx.lineWidth = 2; ctx.strokeRect(x - 14, y - 13, 28, 28);
      if (!ch.opened) { ctx.fillStyle = "#fde68a"; ctx.fillRect(x - 3, y - 2, 6, 7); }
    });
  }

`;
let idx=s.indexOf('  // projectiles'); if(idx>=0){s=s.slice(0,idx)+render+s.slice(idx);console.log('Inserted guaranteed chest render.')} else console.log('projectiles anchor not found.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log('Saved App.jsx:',appPath);
console.log('Done.');
