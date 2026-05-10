// fix14_visible_enemies_chests.cjs
// Fixes enemy shadow-only rendering and chest auto-open.
const fs=require('fs');
const appPath='C:/Users/kakik/aetherion-mmo/src/App.jsx';
if(!fs.existsSync(appPath)){console.error('App.jsx not found:',appPath);process.exit(1)}
let s=fs.readFileSync(appPath,'utf8');
const stamp=new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup=`${appPath}.bak_fix14_${stamp}`;
fs.writeFileSync(backup,s,'utf8');
console.log('Backup App.jsx:',backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);

if(!s.includes('function drawVisibleMonsterBody(')){
const helper=`
function drawVisibleMonsterBody(ctx, m, x, y, sz, tick) {
  const fam = m.family || "slime";
  const body = m.hurt > 0 ? "#ffffff" : (m.color || "#4ade80");
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.fillStyle = body;
  if (fam === "slime") {
    ctx.beginPath(); ctx.ellipse(x, y, sz*.42, sz*.30, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#0f172a"; ctx.fillRect(x-sz*.14, y-sz*.04, 5, 5); ctx.fillRect(x+sz*.09, y-sz*.04, 5, 5);
  } else if (fam === "skeleton") {
    ctx.fillStyle = "#e5e7eb"; ctx.beginPath(); ctx.arc(x, y-sz*.12, sz*.26, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x,y+sz*.08); ctx.lineTo(x,y+sz*.42); ctx.moveTo(x-sz*.18,y+sz*.20); ctx.lineTo(x+sz*.18,y+sz*.20); ctx.stroke();
    ctx.fillStyle = "#111827"; ctx.fillRect(x-sz*.10,y-sz*.16,5,5); ctx.fillRect(x+sz*.06,y-sz*.16,5,5);
  } else if (fam === "ogre") {
    ctx.fillRect(x-sz*.30, y-sz*.22, sz*.60, sz*.66); ctx.strokeRect(x-sz*.30, y-sz*.22, sz*.60, sz*.66);
    ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.moveTo(x-sz*.18,y-sz*.22); ctx.lineTo(x-sz*.34,y-sz*.46); ctx.lineTo(x-sz*.04,y-sz*.24); ctx.fill(); ctx.beginPath(); ctx.moveTo(x+sz*.18,y-sz*.22); ctx.lineTo(x+sz*.34,y-sz*.46); ctx.lineTo(x+sz*.04,y-sz*.24); ctx.fill();
  } else if (fam === "dragon") {
    ctx.beginPath(); ctx.ellipse(x, y, sz*.35, sz*.43, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(239,68,68,.55)"; ctx.beginPath(); ctx.moveTo(x-sz*.08,y); ctx.lineTo(x-sz*.58,y-sz*.26); ctx.lineTo(x-sz*.35,y+sz*.20); ctx.fill(); ctx.beginPath(); ctx.moveTo(x+sz*.08,y); ctx.lineTo(x+sz*.58,y-sz*.26); ctx.lineTo(x+sz*.35,y+sz*.20); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(x, y, sz*.32, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#111827"; ctx.fillRect(x-sz*.11,y-sz*.06,5,5); ctx.fillRect(x+sz*.06,y-sz*.06,5,5);
  }
  ctx.restore();
}
`;
let idx=s.indexOf('function BarUI(');
if(idx>=0){s=s.slice(0,idx)+helper+'\n'+s.slice(idx);console.log('Inserted drawVisibleMonsterBody helper.')}else console.log('BarUI anchor not found.');
}

if(!s.includes('FIX14_VISIBLE_MONSTER_BODY')){
const insert=`
    // FIX14_VISIBLE_MONSTER_BODY
    drawVisibleMonsterBody(ctx, m, x, y + bob - sz * 0.08, sz, s.tick);

`;
let idx=s.indexOf('    // HP');
if(idx>=0){s=s.slice(0,idx)+insert+s.slice(idx);console.log('Inserted visible monster body.')}else console.log('Monster HP anchor not found.');
}

s=s.replace(/const hpPct = m\.hp \/ m\.maxHp;/g,'const hpPct = Math.max(0, Math.min(1, m.hp / (m.maxHp || 1)));');

if(!s.includes('function updateChestsV2(')){
const chest=`
function addItemToInventorySafe(s, item, qty = 1) {
  if (!s || !item) return;
  const ex = s.inventory.find((i) => i.name === item.name);
  if (ex) ex.qty += qty;
  else s.inventory.push({ ...item, qty });
}
function updateChestsV2() {
  const st = stateRef.current;
  if (!st || !st.chests || !st.player) return;
  const p = st.player;
  st.chests.forEach((ch) => {
    if (!ch || ch.opened) return;
    if (dist(p.x, p.y, ch.x, ch.y) < TILE * 0.95) {
      const online = wsRef.current && wsRef.current.readyState === WebSocket.OPEN && typeof syncChestOpen === "function";
      ch.opened = true;
      if (online) {
        syncChestOpen(ch);
        spawnFloatingText(st, ch.x, ch.y - 22, "CHEST!", "#ffd700");
        spawnParticles(st, ch.x, ch.y, "#ffd700", 12);
        return;
      }
      if (ch.reward?.kind === "gold") { p.gold += ch.reward.gold || 0; spawnFloatingText(st, ch.x, ch.y - 24, "+" + (ch.reward.gold || 0) + "G", "#ffd700"); }
      else if (ch.reward?.kind === "item") { const item = ITEM_TYPES[ch.reward.itemIndex || 0] || ITEM_TYPES[0]; addItemToInventorySafe(st, item, ch.reward.qty || 1); spawnFloatingText(st, ch.x, ch.y - 24, item.name + " GET", "#4ade80"); }
      else if (ch.reward?.item) addItemToInventorySafe(st, ch.reward.item, ch.reward.item.qty || 1);
      spawnParticles(st, ch.x, ch.y, "#ffd700", 18);
      !mute && sfxRef.current?.play("coin");
    }
  });
}
`;
let idx=s.indexOf('function updateMonsters()');
if(idx>=0){s=s.slice(0,idx)+chest+'\n'+s.slice(idx);console.log('Inserted updateChestsV2.')}else console.log('updateMonsters anchor not found.');
}
if(!s.includes('updateChestsV2();')){
s=s.replace('updateMonsters();\n    updateProjectiles();','updateChestsV2();\n    updateMonsters();\n    updateProjectiles();');
console.log('Added updateChestsV2 call.');
}
if(!s.includes('FIX14_CHEST_RENDER')){
const render=`
  // FIX14_CHEST_RENDER
  if (s.chests) {
    s.chests.forEach((ch) => {
      const x = ch.x - cam.x, y = ch.y - cam.y;
      if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
      ctx.fillStyle = "rgba(0,0,0,0.28)"; ctx.beginPath(); ctx.ellipse(x, y + 13, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ch.opened ? "#6b7280" : "#b45309"; ctx.fillRect(x - 14, y - 8, 28, 20);
      ctx.fillStyle = ch.opened ? "#9ca3af" : "#f59e0b"; ctx.fillRect(x - 14, y - 13, 28, 8);
      ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 2; ctx.strokeRect(x - 14, y - 13, 28, 28);
      if (!ch.opened) { ctx.fillStyle = "#fde68a"; ctx.fillRect(x - 3, y - 2, 6, 7); }
    });
  }

`;
let idx=s.indexOf('  // projectiles');
if(idx>=0){s=s.slice(0,idx)+render+s.slice(idx);console.log('Inserted chest render.')}else console.log('projectiles anchor not found.');
}
fs.writeFileSync(appPath,s,'utf8');
console.log('Saved App.jsx:',appPath);
console.log('Done.');
