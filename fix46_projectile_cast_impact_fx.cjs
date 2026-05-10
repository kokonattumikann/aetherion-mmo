// fix46_projectile_cast_impact_fx.cjs
// Adds clean remote FX for projectiles:
// - Other players see the launch/cast particles when a skill/magic projectile is fired.
// - Other players see wall-impact particles when the remote projectile hits a wall.
// - Remote projectiles stop at walls instead of visually passing through.
// Does not touch moya/spawnWarning.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}

// ================= App.jsx =================
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:', appPath); process.exit(1); }
backup(appPath,'fix46');
let s=decode(fs.readFileSync(appPath,'utf8'));
let appChanged=false;

// 1) Helper to broadcast simple particle FX.
if(!s.includes('function sendParticleFxFix46(')){
const helper=`
function sendParticleFxFix46(x, y, color = "#fbbf24", count = 10, kind = "fx") {
  const st = stateRef.current;
  if (!st || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  wsRef.current.send(JSON.stringify({
    type: "particleFx",
    id: onlineIdRef.current,
    mode: st.mode || "field",
    x,
    y,
    color,
    count,
    kind,
  }));
}
`;
let idx=s.indexOf('function sendSkillProjectileFix42(');
if(idx<0) idx=s.indexOf('function sendSkillFxFix31(');
if(idx<0) idx=s.indexOf('function sendAttackFxFix30(');
if(idx>=0){ s=s.slice(0,idx)+helper+'\n'+s.slice(idx); appChanged=true; console.log('Inserted sendParticleFxFix46 helper.'); }
else console.log('Could not insert particleFx helper.');
}

// 2) Receive particleFx from other players.
if(!s.includes('FIX46_PARTICLE_FX_RECEIVE')){
const receive=`
      // FIX46_PARTICLE_FX_RECEIVE
      if (msg.type === "particleFx" && st) {
        if ((msg.mode || "field") === (st.mode || "field") && msg.id !== onlineIdRef.current) {
          if (typeof msg.x === "number" && typeof msg.y === "number") {
            spawnParticles(st, msg.x, msg.y, msg.color || "#fbbf24", Math.max(1, Math.min(30, Number(msg.count) || 10)));
          }
        }
      }
`;
let idx=s.indexOf('      if (msg.type === "chat" && st) {');
if(idx>=0){ s=s.slice(0,idx)+receive+s.slice(idx); appChanged=true; console.log('Inserted particleFx receive handler.'); }
else console.log('chat handler anchor not found for particleFx receive.');
}

// 3) Send skill cast/launch particles. This mirrors the shooter's local cast burst.
if(!s.includes('FIX46_SKILL_CAST_PARTICLE_SEND')){
  const old='spawnParticles(s, p.x, p.y, sk.color || p.color, 16);';
  const neu='spawnParticles(s, p.x, p.y, sk.color || p.color, 16);\n  sendParticleFxFix46(p.x, p.y, sk.color || p.color, 16, "skillCast"); // FIX46_SKILL_CAST_PARTICLE_SEND';
  if(s.includes(old)){ s=s.replace(old,neu); appChanged=true; console.log('Patched skill cast launch particle sync.'); }
  else console.log('skill cast particle anchor not found.');
}

// 4) Send wall impact particles for local projectiles.
if(!s.includes('FIX46_PROJECTILE_WALL_IMPACT_SEND')){
  const old='if (!t.valid || !isPassableTile(t.t)) { pr.life = 0; spawnParticles(s, pr.x, pr.y, pr.color, 10); return; }';
  const neu='if (!t.valid || !isPassableTile(t.t)) { pr.life = 0; spawnParticles(s, pr.x, pr.y, pr.color, 10); sendParticleFxFix46(pr.x, pr.y, pr.color, 10, "projectileWallImpact"); /* FIX46_PROJECTILE_WALL_IMPACT_SEND */ return; }';
  if(s.includes(old)){ s=s.replace(old,neu); appChanged=true; console.log('Patched local projectile wall impact FX sync.'); }
  else console.log('local projectile wall impact anchor not found.');
}

// 5) Make remote projectiles collide with local map and burst, instead of passing through walls.
if(!s.includes('FIX46_REMOTE_PROJECTILE_WALL_COLLISION')){
  const old='rp.alpha = rp.life / (rp.maxLife || 1);';
  const neu=`const rtFix46 = tileAt(s.map, rp.x, rp.y);
      if (!rtFix46.valid || !isPassableTile(rtFix46.t)) {
        spawnParticles(s, rp.x, rp.y, rp.color || "#fbbf24", 10);
        rp.life = 0;
      }
      rp.alpha = rp.life / (rp.maxLife || 1); // FIX46_REMOTE_PROJECTILE_WALL_COLLISION`;
  // Replace only first occurrence in remote projectile update block. If duplicate occurrences exist, this is still safe.
  if(s.includes(old)){ s=s.replace(old,neu); appChanged=true; console.log('Patched remote projectile wall collision/burst.'); }
  else console.log('remote projectile alpha anchor not found.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(appChanged?'App.jsx patched.':'App.jsx: no changes or already applied.');

// ================= server.cjs =================
if(!fs.existsSync(serverPath)){ console.log('server.cjs not found; skipped server relay.'); console.log('Done.'); process.exit(0); }
backup(serverPath,'fix46');
let sv=fs.readFileSync(serverPath,'utf8');
let serverChanged=false;

// 6) Relay particleFx messages to other clients.
if(!sv.includes('FIX46_PARTICLEFX_RELAY')){
  const chatBlock="if(msg.type==='chat'){broadcast({type:'chat',from:String(msg.from||'Player').slice(0,16),text:String(msg.text||'').slice(0,120)},ws);return}";
  const relay=`if(msg.type==='particleFx'){
      // FIX46_PARTICLEFX_RELAY
      broadcast({type:'particleFx',id,mode:msg.mode||players.get(id)?.mode||'field',x:nnum(msg.x),y:nnum(msg.y),color:msg.color||'#fbbf24',count:nnum(msg.count,10),kind:msg.kind||'fx'},ws);
      return;
    }
    `+chatBlock;
  if(sv.includes(chatBlock)){ sv=sv.replace(chatBlock,relay); serverChanged=true; console.log('Inserted server particleFx relay.'); }
  else console.log('server chat block anchor not found for particleFx relay.');
}

fs.writeFileSync(serverPath,sv,'utf8');
console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');
console.log('Done.');
