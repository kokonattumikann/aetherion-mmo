// fix42_projectile_sync_clean_remote_fx.cjs
// Goal:
// - Remote clients should see actual skill/magic bullets, not only scattered trail particles.
// - Remove the artificial attackFx trail particles that made remote skill FX look like particles scattered along the path.
// - Add robust projectile launch sync for s.projectiles.push({...vx,vy,color...}).
// - Add remote projectile update/render and server relay if missing.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
function findMatchingParen(src, openIdx){
  let depth=0,inStr=null,esc=false,line=false,block=false;
  for(let i=openIdx;i<src.length;i++){
    const ch=src[i], nx=src[i+1];
    if(line){ if(ch==='\n') line=false; continue; }
    if(block){ if(ch==='*'&&nx==='/'){block=false;i++;} continue; }
    if(inStr){ if(esc){esc=false;continue;} if(ch==='\\'){esc=true;continue;} if(ch===inStr){inStr=null;continue;} continue; }
    if(ch==='/'&&nx==='/'){line=true;i++;continue;}
    if(ch==='/'&&nx==='*'){block=true;i++;continue;}
    if(ch==='"'||ch==="'"||ch==='`'){inStr=ch;continue;}
    if(ch==='(') depth++;
    if(ch===')'){ depth--; if(depth===0) return i; }
  }
  return -1;
}

// ================= App.jsx =================
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:', appPath); process.exit(1); }
backup(appPath,'fix42');
let s=decode(fs.readFileSync(appPath,'utf8'));
let appChanged=false;

// 1) Remove artificial trail particles from attackFx receiver. Keep launch/impact particles only.
if(s.includes('FIX31_ATTACKFX_RECEIVE_TRAIL')){
  const trailRe=/\n\s*\/\/ FIX31_ATTACKFX_RECEIVE_TRAIL\s*\n\s*if \(typeof msg\.x === "number"[\s\S]*?\n\s*\}\s*\n\s*\}/;
  if(trailRe.test(s)){
    s=s.replace(trailRe,'');
    appChanged=true;
    console.log('Removed artificial FIX31 attackFx trail particles.');
  }else{
    console.log('FIX31 trail marker found, but regex did not match; leaving it.');
  }
}

// 2) Add projectile send helper.
if(!s.includes('function sendSkillProjectileFix42(')){
const helper=`
function sendSkillProjectileFix42(pr) {
  const st = stateRef.current;
  if (!st || !pr || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  const vx = Number(pr.vx || 0), vy = Number(pr.vy || 0);
  if (!Number.isFinite(vx) || !Number.isFinite(vy)) return;
  wsRef.current.send(JSON.stringify({
    type: "skillProjectile",
    id: onlineIdRef.current,
    mode: st.mode || "field",
    x: Number(pr.x || 0),
    y: Number(pr.y || 0),
    vx,
    vy,
    color: pr.color || "#fbbf24",
    life: Math.min(90, Number(pr.life || pr.maxLife || 60)),
    size: Number(pr.size || pr.radius || 5),
    kind: pr.kind || "projectile",
  }));
}
`;
let idx=s.indexOf('function sendSkillFxFix31(');
if(idx<0) idx=s.indexOf('function sendAttackFxFix30(');
if(idx<0) idx=s.indexOf('function monsterFromServer(');
if(idx<0) idx=s.indexOf('function applyAOE(');
if(idx>=0){s=s.slice(0,idx)+helper+'\n'+s.slice(idx); appChanged=true; console.log('Inserted sendSkillProjectileFix42 helper.');}
else console.log('Could not find helper insertion anchor.');
}

// 3) Patch all s.projectiles.push({...}) calls with vx/vy/color to send the actual projectile.
if(!s.includes('FIX42_SEND_PROJECTILE_LAUNCH')){
  let pos=0, patched=0;
  while(true){
    const call=s.indexOf('s.projectiles.push(', pos);
    if(call<0) break;
    const open=s.indexOf('(', call);
    const close=findMatchingParen(s, open);
    if(close<0){ pos=call+1; continue; }
    const stmtEnd = s.indexOf(';', close);
    if(stmtEnd<0){ pos=close+1; continue; }
    const stmt=s.slice(call, stmtEnd+1);
    if(stmt.includes('FIX42_SEND_PROJECTILE_LAUNCH') || stmt.includes('sendSkillProjectileFix42')){ pos=stmtEnd+1; continue; }
    const body=s.slice(open+1, close);
    if(body.includes('vx') && body.includes('vy') && body.includes('color')){
      const inject='\n        sendSkillProjectileFix42(s.projectiles[s.projectiles.length - 1]); // FIX42_SEND_PROJECTILE_LAUNCH';
      s=s.slice(0,stmtEnd+1)+inject+s.slice(stmtEnd+1);
      patched++;
      pos=stmtEnd+inject.length+1;
    }else{
      pos=stmtEnd+1;
    }
  }
  if(patched>0){ appChanged=true; console.log('Patched projectile launch sync blocks:', patched); }
  else console.log('No projectile launch blocks patched. If magic bullets still do not sync, App.jsx projectile creation may use another pattern.');
}

// 4) Receive remote projectile launches.
if(!s.includes('FIX42_SKILL_PROJECTILE_RECEIVE')){
const receive=`
      // FIX42_SKILL_PROJECTILE_RECEIVE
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
            size: Math.max(3, Math.min(10, Number(msg.size) || 5)),
            alpha: 1,
            kind: msg.kind || "projectile",
          });
        }
      }
`;
let idx=s.indexOf('      if (msg.type === "chat" && st) {');
if(idx>=0){s=s.slice(0,idx)+receive+s.slice(idx); appChanged=true; console.log('Inserted skillProjectile receive handler.');}
else console.log('chat handler anchor not found for skillProjectile receive.');
}

// 5) Update remote projectiles. Use no continuous particle trail; just move the bullet.
if(!s.includes('FIX42_REMOTE_PROJECTILE_UPDATE')){
const anchor='s.particles = s.particles.filter((pt) => pt.life > 0);';
const upd=`// FIX42_REMOTE_PROJECTILE_UPDATE
    s.remoteProjectiles = (s.remoteProjectiles || []).filter((rp) => rp.life > 0);
    s.remoteProjectiles.forEach((rp) => {
      rp.life--;
      rp.x += rp.vx;
      rp.y += rp.vy;
      rp.alpha = rp.life / (rp.maxLife || 1);
    });
    `;
if(s.includes(anchor)){s=s.replace(anchor,upd+anchor); appChanged=true; console.log('Inserted remote projectile update.');}
else console.log('particles update anchor not found.');
}

// 6) Render remote projectiles before monsters. This is actual bullet rendering, not scattered particles.
if(!s.includes('FIX42_REMOTE_PROJECTILE_RENDER')){
const anchor='  // monsters\n  s.monsters.forEach((m) => {';
const render=`  // FIX42_REMOTE_PROJECTILE_RENDER
  (s.remoteProjectiles || []).forEach((rp) => {
    const x = rp.x - cam.x;
    const y = rp.y - cam.y;
    if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0.25, rp.alpha || 1);
    ctx.fillStyle = rp.color || "#fbbf24";
    ctx.shadowColor = rp.color || "#fbbf24";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(x, y, rp.size || 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

`;
if(s.includes(anchor)){s=s.replace(anchor,render+anchor); appChanged=true; console.log('Inserted remote projectile render.');}
else console.log('monster render anchor not found for remote projectile render.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(appChanged?'App.jsx patched.':'App.jsx: no changes or already applied.');

// ================= server.cjs =================
if(!fs.existsSync(serverPath)){ console.log('server.cjs not found; skipped server relay.'); console.log('Done.'); process.exit(0); }
backup(serverPath,'fix42');
let sv=fs.readFileSync(serverPath,'utf8');
let serverChanged=false;

// 7) Relay skillProjectile messages.
if(!sv.includes('FIX42_SKILL_PROJECTILE_RELAY') && !sv.includes('FIX32_SKILL_PROJECTILE_RELAY')){
  const chatBlock="if(msg.type==='chat'){broadcast({type:'chat',from:String(msg.from||'Player').slice(0,16),text:String(msg.text||'').slice(0,120)},ws);return}";
  const relay=`if(msg.type==='skillProjectile'){
      // FIX42_SKILL_PROJECTILE_RELAY
      broadcast({type:'skillProjectile',id,mode:msg.mode||players.get(id)?.mode||'field',x:nnum(msg.x),y:nnum(msg.y),vx:nnum(msg.vx),vy:nnum(msg.vy),color:msg.color||'#fbbf24',life:nnum(msg.life,60),size:nnum(msg.size,5),kind:msg.kind||'projectile'},ws);
      return;
    }
    `+chatBlock;
  if(sv.includes(chatBlock)){sv=sv.replace(chatBlock,relay); serverChanged=true; console.log('Inserted server skillProjectile relay.');}
  else console.log('chat block anchor not found for skillProjectile relay.');
}else if(sv.includes('FIX32_SKILL_PROJECTILE_RELAY') && !sv.includes('size:nnum(msg.size')){
  // upgrade older relay to include size
  const old="color:msg.color||'#fbbf24',life:nnum(msg.life,60),kind:msg.kind||'projectile'";
  const neu="color:msg.color||'#fbbf24',life:nnum(msg.life,60),size:nnum(msg.size,5),kind:msg.kind||'projectile'";
  if(sv.includes(old)){sv=sv.replace(old,neu); serverChanged=true; console.log('Upgraded existing skillProjectile relay with size.');}
}

fs.writeFileSync(serverPath,sv,'utf8');
console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');
console.log('Done.');
