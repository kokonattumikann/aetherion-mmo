// fix32_projectile_trails_spawn_warning.cjs
// - Syncs actual visible skill/magic projectile trajectories to other players.
// - Re-adds missing spawn warning render for "もや...".
// - Adds/updates server relay for skillProjectile.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}

if(!fs.existsSync(appPath)){ console.error('App.jsx not found:', appPath); process.exit(1); }
backup(appPath,'fix32');
let s=decode(fs.readFileSync(appPath,'utf8'));
let changed=false;

// 1) Add helper to send a projectile launch with velocity/lifetime.
if(!s.includes('function sendSkillProjectileFix32(')){
const helper=`
function sendSkillProjectileFix32(pr) {
  const st = stateRef.current;
  if (!st || !pr || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  wsRef.current.send(JSON.stringify({
    type: "skillProjectile",
    id: onlineIdRef.current,
    mode: st.mode || "field",
    x: pr.x,
    y: pr.y,
    vx: pr.vx,
    vy: pr.vy,
    color: pr.color || "#fbbf24",
    life: Math.min(90, pr.life || pr.maxLife || 60),
    kind: pr.kind || "projectile",
  }));
}
`;
let idx=s.indexOf('function sendSkillFxFix31(');
if(idx<0) idx=s.indexOf('function sendAttackFxFix30(');
if(idx<0) idx=s.indexOf('function monsterFromServer(');
if(idx>=0){ s=s.slice(0,idx)+helper+'\n'+s.slice(idx); console.log('Inserted sendSkillProjectileFix32 helper.'); changed=true; }
else console.log('Could not insert projectile helper.');
}

// 2) When local projectile arrays receive a new projectile object, send it to others.
if(!s.includes('FIX32_SEND_PROJECTILE_LAUNCH')){
  // Patch all direct s.projectiles.push({ ... }); blocks by appending sendSkillProjectileFix32(last projectile).
  let count=0;
  s=s.replace(/s\.projectiles\.push\(\{([\s\S]*?)\}\);/g, (match, body) => {
    if(match.includes('FIX32_SEND_PROJECTILE_LAUNCH')) return match;
    // Only sync projectiles that have vx/vy/color; avoid accidental non-projectile objects.
    if(!body.includes('vx:') || !body.includes('vy:') || !body.includes('color:')) return match;
    count++;
    return `s.projectiles.push({${body}});\n        sendSkillProjectileFix32(s.projectiles[s.projectiles.length - 1]); // FIX32_SEND_PROJECTILE_LAUNCH`;
  });
  if(count>0){ console.log('Patched projectile launch sync blocks:', count); changed=true; }
  else console.log('No projectile launch blocks patched.');
}

// 3) Receive remote projectile launches.
if(!s.includes('FIX32_SKILL_PROJECTILE_RECEIVE')){
const receive=`
      // FIX32_SKILL_PROJECTILE_RECEIVE
      if (msg.type === "skillProjectile" && st) {
        if ((msg.mode || "field") === (st.mode || "field") && msg.id !== onlineIdRef.current) {
          st.remoteProjectiles = st.remoteProjectiles || [];
          st.remoteProjectiles.push({
            id: "rp_" + Date.now() + "_" + Math.random(),
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 0,
            vx: Number(msg.vx) || 0,
            vy: Number(msg.vy) || 0,
            color: msg.color || "#fbbf24",
            life: Math.min(90, Number(msg.life) || 60),
            maxLife: Math.min(90, Number(msg.life) || 60),
            alpha: 1,
            kind: msg.kind || "projectile",
          });
        }
      }
`;
let idx=s.indexOf('      if (msg.type === "chat" && st) {');
if(idx>=0){ s=s.slice(0,idx)+receive+s.slice(idx); console.log('Inserted skillProjectile receive handler.'); changed=true; }
else console.log('chat handler anchor not found for skillProjectile receive.');
}

// 4) Update remote projectiles in main update loop before particles.
if(!s.includes('FIX32_REMOTE_PROJECTILE_UPDATE')){
const anchor='s.particles = s.particles.filter((pt) => pt.life > 0);';
const upd=`// FIX32_REMOTE_PROJECTILE_UPDATE
    s.remoteProjectiles = (s.remoteProjectiles || []).filter((rp) => rp.life > 0);
    s.remoteProjectiles.forEach((rp) => {
      rp.life--;
      rp.x += rp.vx;
      rp.y += rp.vy;
      rp.alpha = rp.life / (rp.maxLife || 1);
      if (s.tick % 3 === 0) spawnParticles(s, rp.x, rp.y, rp.color, 1);
    });
    `;
if(s.includes(anchor)){ s=s.replace(anchor, upd+anchor); console.log('Inserted remote projectile update.'); changed=true; }
else console.log('particle update anchor not found.');
}

// 5) Render remote projectiles after local projectiles.
if(!s.includes('FIX32_REMOTE_PROJECTILE_RENDER')){
const anchor='  // monsters\n  s.monsters.forEach((m) => {';
const render=`  // FIX32_REMOTE_PROJECTILE_RENDER
  (s.remoteProjectiles || []).forEach((rp) => {
    const x = rp.x - cam.x;
    const y = rp.y - cam.y;
    if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0.2, rp.alpha || 1);
    ctx.fillStyle = rp.color || "#fbbf24";
    ctx.shadowColor = rp.color || "#fbbf24";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(x, y, rp.kind === "pierce" ? 6 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

`;
if(s.includes(anchor)){ s=s.replace(anchor, render+anchor); console.log('Inserted remote projectile render.'); changed=true; }
else console.log('monster render anchor not found for remote projectile render.');
}

// 6) Re-add spawn warning render before monsters. In uploaded App.jsx this was missing.
if(!s.includes('FIX32_SPAWN_WARNING_RENDER')){
const anchor='  // monsters\n  s.monsters.forEach((m) => {';
const render=`  // FIX32_SPAWN_WARNING_RENDER
  if (s.spawnWarnings) {
    const nowFix32 = Date.now();
    s.spawnWarnings = s.spawnWarnings.filter((w) => w.until > nowFix32);
    s.spawnWarnings.forEach((w) => {
      const x = w.x - cam.x;
      const y = w.y - cam.y;
      if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
      const pulse = 0.55 + Math.sin(s.tick * 0.22) * 0.25;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = "rgba(168,85,247,0.35)";
      ctx.beginPath(); ctx.ellipse(x, y + 8, TILE * 0.55, TILE * 0.25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(216,180,254,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, TILE * 0.34 + Math.sin(s.tick * 0.16) * 4, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(0,0,0,0.7)";
      ctx.lineWidth = 3;
      ctx.strokeText("もや...", x, y - 22);
      ctx.fillText("もや...", x, y - 22);
      ctx.restore();
    });
  }

`;
if(s.includes(anchor)){ s=s.replace(anchor, render+anchor); console.log('Inserted spawn warning render.'); changed=true; }
else console.log('monster render anchor not found for spawn warning.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'App.jsx patched.':'App.jsx: no changes or already applied.');

// ===== server.cjs relay =====
if(!fs.existsSync(serverPath)){ console.log('server.cjs not found; server relay patch skipped.'); console.log('Done.'); process.exit(0); }
backup(serverPath,'fix32');
let sv=fs.readFileSync(serverPath,'utf8');
let serverChanged=false;

if(!sv.includes('FIX32_SKILL_PROJECTILE_RELAY')){
  const chatBlock="if(msg.type==='chat'){broadcast({type:'chat',from:String(msg.from||'Player').slice(0,16),text:String(msg.text||'').slice(0,120)},ws);return}";
  const relay=`if(msg.type==='skillProjectile'){
      // FIX32_SKILL_PROJECTILE_RELAY
      broadcast({type:'skillProjectile',id,mode:msg.mode||players.get(id)?.mode||'field',x:nnum(msg.x),y:nnum(msg.y),vx:nnum(msg.vx),vy:nnum(msg.vy),color:msg.color||'#fbbf24',life:nnum(msg.life,60),kind:msg.kind||'projectile'},ws);
      return;
    }
    `+chatBlock;
  if(sv.includes(chatBlock)){ sv=sv.replace(chatBlock,relay); console.log('Inserted server skillProjectile relay.'); serverChanged=true; }
  else console.log('chat block anchor not found for skillProjectile relay.');
}

fs.writeFileSync(serverPath,sv,'utf8');
console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');
console.log('Done.');
