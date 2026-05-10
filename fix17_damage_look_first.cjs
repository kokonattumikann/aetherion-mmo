// fix17_damage_look_first.cjs
// Stable first step: restore enemy contact damage + improve enemy look.
// Dungeon server sync is intentionally not patched here to avoid breaking the now-working field sync.
const fs=require('fs');
const appPath='C:/Users/kakik/aetherion-mmo/src/App.jsx';
if(!fs.existsSync(appPath)){console.error('App.jsx not found:',appPath);process.exit(1)}
let s=fs.readFileSync(appPath,'utf8');
const stamp=new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup=`${appPath}.bak_fix17_${stamp}`;
fs.writeFileSync(backup,s,'utf8');
console.log('Backup App.jsx:',backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);

// 1) Server-owned monsters currently return before contact damage.
// Replace the serverOwned block with a version that still damages the player on contact.
if(!s.includes('FIX17_SERVER_OWNED_CONTACT_DAMAGE')){
  const pattern=/if \(m\.serverOwned\) \{[\s\S]*?\/\/ FIX16_SERVER_OWNED_SKIP_LOCAL_AI[\s\S]*?return;\s*\}/;
  const replacement=`if (m.serverOwned) {
        // FIX17_SERVER_OWNED_CONTACT_DAMAGE
        m.animTimer = (m.animTimer || 0) + 1;
        if (m.animTimer > 12) { m.animTimer = 0; m.animFrame = ((m.animFrame || 0) + 1) % 4; }
        const cdServer = dist(p.x, p.y, m.x, m.y);
        if (cdServer < TILE * 0.9 && p.invincible === 0 && s.tick % 75 === 0) {
          const defBonus = p.buffs.defUp > 0 ? 8 : 0;
          const rawAtk = m.atk || Math.round(8 + (m.level || 1) * 2.2);
          const dmg = Math.max(1, rawAtk - (p.def + defBonus) + randInt(-2, 3));
          p.hp = Math.max(0, p.hp - dmg);
          p.invincible = 60;
          spawnFloatingText(s, p.x, p.y - 20, "-" + dmg, "#ef4444");
          spawnParticles(s, p.x, p.y, "#ef4444", 6);
          !mute && sfxRef.current?.play("hit");
        }
        return;
      }`;
  if(pattern.test(s)){
    s=s.replace(pattern,replacement);
    console.log('Patched serverOwned contact damage.');
  }else{
    const anchor='if (m.slow > 0) m.slow--;';
    if(s.includes(anchor)){
      s=s.replace(anchor,anchor+`\n      if (m.serverOwned) {\n        // FIX17_SERVER_OWNED_CONTACT_DAMAGE\n        const cdServer = dist(p.x, p.y, m.x, m.y);\n        if (cdServer < TILE * 0.9 && p.invincible === 0 && s.tick % 75 === 0) {\n          const rawAtk = m.atk || Math.round(8 + (m.level || 1) * 2.2);\n          const dmg = Math.max(1, rawAtk - p.def + randInt(-2, 3));\n          p.hp = Math.max(0, p.hp - dmg); p.invincible = 60;\n          spawnFloatingText(s, p.x, p.y - 20, \"-\" + dmg, \"#ef4444\");\n          spawnParticles(s, p.x, p.y, \"#ef4444\", 6);\n          !mute && sfxRef.current?.play(\"hit\");\n        }\n        return;\n      }`);
      console.log('Inserted fallback serverOwned contact damage.');
    }else console.log('Could not find serverOwned block or slow anchor.');
  }
}else console.log('Contact damage patch already exists.');

// 2) Improve enemy look by replacing the emergency renderer with a richer one.
const improved=`function drawEnemyBodyAndHpFix15(ctx, m, x, y, sz, tick) {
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
}`;
if(/function drawEnemyBodyAndHpFix15\([\s\S]*?\n\}/.test(s)){
  s=s.replace(/function drawEnemyBodyAndHpFix15\([\s\S]*?\n\}/,improved);
  console.log('Improved enemy renderer.');
}else console.log('drawEnemyBodyAndHpFix15 not found; skipped renderer replace.');

fs.writeFileSync(appPath,s,'utf8');
console.log('Saved App.jsx:',appPath);
console.log('Done.');
