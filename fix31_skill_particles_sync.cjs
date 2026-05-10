// fix31_skill_particles_sync.cjs
// Syncs skill/magic colored particles to other players.
// Keeps existing enemy damage particles; adds the missing "caster skill / magic" color particles.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}

// ===== App.jsx =====
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:', appPath); process.exit(1); }
backup(appPath,'fix31');
let s=decode(fs.readFileSync(appPath,'utf8'));
let changed=false;

// 1) Add helper to send colored skill FX.
if(!s.includes('function sendSkillFxFix31(')){
const helper=`
function sendSkillFxFix31(target, color = "#fbbf24", kind = "skill") {
  const st = stateRef.current;
  if (!st || !target || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  const p = st.player;
  wsRef.current.send(JSON.stringify({
    type: "attackFx",
    id: onlineIdRef.current,
    mode: st.mode || "field",
    kind,
    x: p.x,
    y: p.y,
    tx: target.x,
    ty: target.y,
    color,
    count: kind === "projectile" ? 14 : 18,
  }));
}
`;
let idx=s.indexOf('function sendAttackFxFix30(');
if(idx<0) idx=s.indexOf('function monsterFromServer(');
if(idx<0) idx=s.indexOf('function applyAOE(');
if(idx>=0){ s=s.slice(0,idx)+helper+'\n'+s.slice(idx); console.log('Inserted sendSkillFxFix31 helper.'); changed=true; }
else console.log('Could not find helper insertion anchor.');
}

// 2) In projectile hits, sync projectile/skill color particles.
if(!s.includes('FIX31_PROJECTILE_SKILL_FX')){
  const exact='spawnParticles(s, m.x, m.y, pr.color, 8);';
  if(s.includes(exact)){
    s=s.replaceAll(exact, exact+'\n          sendSkillFxFix31(m, pr.color, pr.kind || "projectile"); // FIX31_PROJECTILE_SKILL_FX');
    console.log('Patched projectile skill particles.');
    changed=true;
  } else console.log('Projectile particle anchor not found.');
}

// 3) Broad safety: after local monster-hit particles using a variable color, send the same color once.
// This catches magic/AOE hit loops that use `color` instead of `pr.color`.
if(!s.includes('FIX31_GENERIC_COLOR_SKILL_FX')){
  let genericChanged=false;
  s=s.replace(/spawnParticles\(s, m\.x, m\.y, color, (\d+)\);/g, (match, count, offset) => {
    const next=s.slice(offset, offset+350);
    if(next.includes('sendSkillFxFix31') || !next.includes('syncMonsterState(m)')) return match;
    genericChanged=true;
    return match+'\n          sendSkillFxFix31(m, color, "skill"); // FIX31_GENERIC_COLOR_SKILL_FX';
  });
  if(genericChanged){ console.log('Patched generic color skill particles.'); changed=true; }
  else console.log('No generic color skill particle anchors patched.');
}

// 4) Improve receiver: use count from server/client and add an origin-to-target trail for skill FX.
if(!s.includes('FIX31_ATTACKFX_RECEIVE_TRAIL')){
  const old=`if (typeof msg.x === "number" && typeof msg.y === "number") spawnParticles(st, msg.x, msg.y, msg.color || "#e2e8f0", 8);
          if (typeof msg.tx === "number" && typeof msg.ty === "number") spawnParticles(st, msg.tx, msg.ty, msg.color || "#e2e8f0", 10);`;
  const neu=`if (typeof msg.x === "number" && typeof msg.y === "number") spawnParticles(st, msg.x, msg.y, msg.color || "#e2e8f0", Math.max(8, Math.floor((msg.count || 12) * 0.6)));
          if (typeof msg.tx === "number" && typeof msg.ty === "number") spawnParticles(st, msg.tx, msg.ty, msg.color || "#e2e8f0", msg.count || 14);
          // FIX31_ATTACKFX_RECEIVE_TRAIL
          if (typeof msg.x === "number" && typeof msg.y === "number" && typeof msg.tx === "number" && typeof msg.ty === "number") {
            for (let i = 1; i <= 3; i++) {
              const t = i / 4;
              spawnParticles(st, msg.x + (msg.tx - msg.x) * t, msg.y + (msg.ty - msg.y) * t, msg.color || "#fbbf24", 3);
            }
          }`;
  if(s.includes(old)){
    s=s.replace(old,neu);
    console.log('Improved attackFx receiver with count/trail.');
    changed=true;
  } else console.log('attackFx receive block not found or already changed.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'App.jsx patched.':'App.jsx: no changes or already applied.');

// ===== server.cjs =====
if(!fs.existsSync(serverPath)){ console.log('server.cjs not found; server relay patch skipped.'); console.log('Done.'); process.exit(0); }
backup(serverPath,'fix31');
let sv=fs.readFileSync(serverPath,'utf8');
let serverChanged=false;

// 5) Ensure attackFx relay forwards color/count/kind.
// If fix30 relay already exists but does not forward count/kind, upgrade it.
if(sv.includes('FIX30_ATTACKFX_RELAY') && !sv.includes('count:nnum(msg.count')){
  const re=/broadcast\(\{type:'attackFx',id,x:nnum\(msg\.x\),y:nnum\(msg\.y\),tx:nnum\(msg\.tx\),ty:nnum\(msg\.ty\),mode:msg\.mode\|\|players\.get\(id\)\?\.mode\|\|'field',color:msg\.color\|\|'#e2e8f0'\},ws\);/;
  const repl="broadcast({type:'attackFx',id,x:nnum(msg.x),y:nnum(msg.y),tx:nnum(msg.tx),ty:nnum(msg.ty),mode:msg.mode||players.get(id)?.mode||'field',color:msg.color||'#e2e8f0',kind:msg.kind||'skill',count:nnum(msg.count,14)},ws);";
  if(re.test(sv)){
    sv=sv.replace(re,repl);
    console.log('Upgraded server attackFx relay with kind/count.');
    serverChanged=true;
  } else console.log('Existing attackFx relay found, but upgrade regex did not match.');
}

fs.writeFileSync(serverPath,sv,'utf8');
console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');
console.log('Done.');
