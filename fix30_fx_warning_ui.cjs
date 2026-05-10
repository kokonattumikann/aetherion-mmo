// fix30_fx_warning_ui.cjs
// Stable fix30:
// - Mobile HP/MP/EXP HUD slightly lower, chat button unchanged.
// - Attack FX sync: when a player hits an enemy, other clients see attack particles.
// - Player hit FX sync: when a player takes monster damage, other clients see hit particles.
// - Respawn warning fix: server chooses the respawn position before warning and respawns at that same position.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}

// ===== App.jsx =====
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:', appPath); process.exit(1); }
backup(appPath,'fix30');
let s=decode(fs.readFileSync(appPath,'utf8'));
let appChanged=false;

// 1) Mobile HUD only slightly lower. Chat button position remains as-is.
const uiMoves=[
  ['bottom: ui.inShop ? 264 : 248,','bottom: ui.inShop ? 250 : 234,'],
  ['bottom: ui.inShop ? 318 : 302,','bottom: ui.inShop ? 250 : 234,'],
  ['bottom: ui.inShop ? 172 : 176,','bottom: ui.inShop ? 250 : 234,'],
];
for(const [a,b] of uiMoves){ if(s.includes(a)){ s=s.replaceAll(a,b); appChanged=true; } }

// 2) Add attack FX helper before monsterFromServer/apply helpers if possible.
if(!s.includes('function sendAttackFxFix30(')){
const helper=`
function sendAttackFxFix30(target) {
  const st = stateRef.current;
  if (!st || !target || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  const p = st.player;
  wsRef.current.send(JSON.stringify({
    type: "attackFx",
    id: onlineIdRef.current,
    mode: st.mode || "field",
    x: p.x,
    y: p.y,
    tx: target.x,
    ty: target.y,
    color: "#e2e8f0",
  }));
}
`;
let idx=s.indexOf('function monsterFromServer(');
if(idx<0) idx=s.indexOf('function applyAOE(');
if(idx>=0){s=s.slice(0,idx)+helper+'\n'+s.slice(idx); console.log('Inserted sendAttackFxFix30 helper.'); appChanged=true;}
else console.log('Could not find helper insertion anchor.');
}

// 3) Make syncMonsterState send attack FX as well.
if(!s.includes('FIX30_ATTACK_FX_SEND')){
  const re=/function syncMonsterState\(m\) \{([\s\S]*?)\}/;
  const m=s.match(re);
  if(m){
    const old=m[0];
    const neu=old.replace('{','{\n  // FIX30_ATTACK_FX_SEND\n  sendAttackFxFix30(m);');
    s=s.replace(old,neu);
    console.log('Patched syncMonsterState to send attack FX.');
    appChanged=true;
  } else console.log('syncMonsterState function not found.');
}

// 4) Receive attackFx and playerHitFx in websocket onmessage before chat handler.
if(!s.includes('FIX30_FX_RECEIVE')){
const receive=`
      // FIX30_FX_RECEIVE
      if (msg.type === "attackFx" && st) {
        if ((msg.mode || "field") === (st.mode || "field") && msg.id !== onlineIdRef.current) {
          if (typeof msg.x === "number" && typeof msg.y === "number") spawnParticles(st, msg.x, msg.y, msg.color || "#e2e8f0", 8);
          if (typeof msg.tx === "number" && typeof msg.ty === "number") spawnParticles(st, msg.tx, msg.ty, msg.color || "#e2e8f0", 10);
        }
      }
      if (msg.type === "playerHitFx" && st) {
        if ((msg.mode || "field") === (st.mode || "field") && msg.id !== onlineIdRef.current) {
          const op = remotePlayersRef.current?.[msg.id];
          const x = typeof msg.x === "number" ? msg.x : op?.x;
          const y = typeof msg.y === "number" ? msg.y : op?.y;
          if (typeof x === "number" && typeof y === "number") {
            spawnParticles(st, x, y, "#ef4444", 9);
            if (msg.dmg) spawnFloatingText(st, x, y - 22, "-" + msg.dmg, "#ef4444");
          }
        }
      }
`;
let idx=s.indexOf('      if (msg.type === "chat" && st) {');
if(idx>=0){s=s.slice(0,idx)+receive+s.slice(idx); console.log('Inserted FX receive handlers.'); appChanged=true;}
else console.log('chat handler anchor not found for FX receive.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(appChanged?'App.jsx patched.':'App.jsx: no changes or already applied.');

// ===== server.cjs =====
if(!fs.existsSync(serverPath)){ console.log('server.cjs not found; server patch skipped.'); console.log('Done.'); process.exit(0); }
backup(serverPath,'fix30');
let sv=fs.readFileSync(serverPath,'utf8');
let serverChanged=false;

// 5) Relay attackFx messages from one client to other clients.
if(!sv.includes('FIX30_ATTACKFX_RELAY')){
  const chatBlock="if(msg.type==='chat'){broadcast({type:'chat',from:String(msg.from||'Player').slice(0,16),text:String(msg.text||'').slice(0,120)},ws);return}";
  const relay=`if(msg.type==='attackFx'){
      // FIX30_ATTACKFX_RELAY
      broadcast({type:'attackFx',id,x:nnum(msg.x),y:nnum(msg.y),tx:nnum(msg.tx),ty:nnum(msg.ty),mode:msg.mode||players.get(id)?.mode||'field',color:msg.color||'#e2e8f0'},ws);
      return;
    }
    `+chatBlock;
  if(sv.includes(chatBlock)){
    sv=sv.replace(chatBlock,relay);
    console.log('Patched server attackFx relay.');
    serverChanged=true;
  } else console.log('chat block anchor not found for attackFx relay.');
}

// 6) Broadcast playerHitFx to others when a monster damages a player.
if(!sv.includes('FIX30_PLAYER_HIT_FX')){
  const old="send(np.p.ws,{type:'playerDamage',dmg,monsterId:m.id})";
  const neu="send(np.p.ws,{type:'playerDamage',dmg,monsterId:m.id}); broadcast({type:'playerHitFx',id:np.p.id,x:np.p.x,y:np.p.y,dmg,mode:np.p.mode||mode,monsterId:m.id},np.p.ws) /* FIX30_PLAYER_HIT_FX */";
  if(sv.includes(old)){
    sv=sv.replaceAll(old,neu);
    console.log('Patched server playerHitFx broadcast.');
    serverChanged=true;
  } else console.log('playerDamage send anchor not found.');
}

// 7) Respawn warning should choose and store the future respawn position, then respawn there.
if(!sv.includes('FIX30_RESPAWN_POS_WARNING')){
  const warnOld="broadcast({type:'spawnWarning',id:m.id,x:m.x,y:m.y,ms:3000},null);";
  const warnNew="const wrp=randomPass(map,mode); m.respawnX=wrp.x; m.respawnY=wrp.y; broadcast({type:'spawnWarning',id:m.id,x:m.respawnX,y:m.respawnY,ms:3000},null); // FIX30_RESPAWN_POS_WARNING";
  if(sv.includes(warnOld)){
    sv=sv.replace(warnOld,warnNew);
    console.log('Patched spawn warning to use future respawn position.');
    serverChanged=true;
  } else console.log('spawnWarning broadcast anchor not found.');

  const respawnOld="const rp=randomPass(map,mode);\n        m.x=rp.x; m.y=rp.y; m.tx=rp.x; m.ty=rp.y;";
  const respawnNew="const rp=(m.respawnX&&m.respawnY)?{x:m.respawnX,y:m.respawnY}:randomPass(map,mode);\n        m.x=rp.x; m.y=rp.y; m.tx=rp.x; m.ty=rp.y; m.respawnX=0; m.respawnY=0;";
  if(sv.includes(respawnOld)){
    sv=sv.replace(respawnOld,respawnNew);
    console.log('Patched respawn to use warning position.');
    serverChanged=true;
  } else console.log('respawn position anchor not found.');
}

fs.writeFileSync(serverPath,sv,'utf8');
console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');
console.log('Done.');
