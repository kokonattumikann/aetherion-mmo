// fix33_respawn_warning_visible.cjs
// Makes dungeon respawn warning visible:
// - Server chooses respawn position near a dungeon player, not random offscreen.
// - Server broadcasts spawnWarning at that chosen position.
// - Client robustly receives and renders spawnWarning even if older patch missed it.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}

// ===== App.jsx robust receive/render =====
if(fs.existsSync(appPath)){
  backup(appPath,'fix33');
  let s=decode(fs.readFileSync(appPath,'utf8'));
  let appChanged=false;

  // Robust receive handler for spawnWarning.
  if(!s.includes('FIX33_SPAWN_WARNING_RECEIVE')){
    const receive=`
      // FIX33_SPAWN_WARNING_RECEIVE
      if (msg.type === "spawnWarning" && st) {
        if ((msg.mode || st.mode || "dungeon") === (st.mode || "field")) {
          st.spawnWarnings = st.spawnWarnings || [];
          const until = Date.now() + (msg.ms || 3600);
          const found = st.spawnWarnings.find((w) => String(w.id) === String(msg.id));
          if (found) { found.x = msg.x; found.y = msg.y; found.until = until; }
          else st.spawnWarnings.push({ id: msg.id || ("sw_" + Date.now()), x: msg.x, y: msg.y, until });
        }
      }
`;
    const idx=s.indexOf('      if (msg.type === "chat" && st) {');
    if(idx>=0){s=s.slice(0,idx)+receive+s.slice(idx); console.log('Inserted robust spawnWarning receive handler.'); appChanged=true;}
    else console.log('App.jsx: chat handler anchor not found for spawnWarning receive.');
  }

  // Robust render before monsters.
  if(!s.includes('FIX33_SPAWN_WARNING_RENDER')){
    const render=`  // FIX33_SPAWN_WARNING_RENDER
  if (s.spawnWarnings) {
    const nowFix33 = Date.now();
    s.spawnWarnings = s.spawnWarnings.filter((w) => w.until > nowFix33);
    s.spawnWarnings.forEach((w) => {
      const x = w.x - cam.x;
      const y = w.y - cam.y;
      if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
      const pulse = 0.55 + Math.sin(s.tick * 0.24) * 0.25;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = "rgba(168,85,247,0.38)";
      ctx.beginPath(); ctx.ellipse(x, y + 8, TILE * 0.62, TILE * 0.28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(216,180,254,0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, TILE * 0.36 + Math.sin(s.tick * 0.18) * 5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(0,0,0,0.75)";
      ctx.lineWidth = 3;
      ctx.strokeText("もや...", x, y - 22);
      ctx.fillText("もや...", x, y - 22);
      ctx.restore();
    });
  }

`;
    const anchor='  // monsters\n  s.monsters.forEach((m) => {';
    if(s.includes(anchor)){s=s.replace(anchor, render+anchor); console.log('Inserted robust spawnWarning render.'); appChanged=true;}
    else console.log('App.jsx: monster render anchor not found for spawnWarning render.');
  }

  fs.writeFileSync(appPath,s,'utf8');
  console.log(appChanged?'App.jsx patched.':'App.jsx: no changes or already applied.');
}else console.log('App.jsx not found; skipped client patch.');

// ===== server.cjs visible warning position =====
if(!fs.existsSync(serverPath)){ console.log('server.cjs not found; skipped server patch.'); console.log('Done.'); process.exit(0); }
backup(serverPath,'fix33');
let sv=fs.readFileSync(serverPath,'utf8');
let serverChanged=false;

// Add helper to choose a passable tile near a dungeon player.
if(!sv.includes('function randomPassNearFix33(')){
  const helper=`
function randomPassNearFix33(map,mode,cx,cy){
  if(!Number.isFinite(cx)||!Number.isFinite(cy)) return randomPass(map,mode);
  const cc=Math.floor(cx/TILE), rr=Math.floor(cy/TILE);
  for(let i=0;i<500;i++){
    const rad=ri(3,6);
    const c=clamp(cc+ri(-rad,rad),1,COLS-2);
    const r=clamp(rr+ri(-rad,rad),1,ROWS-2);
    const t=map[r][c];
    if(mode==='dungeon'){
      if(t===TT.DUNGEON_FLOOR) return {x:c*TILE+TILE/2,y:r*TILE+TILE/2};
    }else if(!BLOCK.has(t)&&t!==TT.TOWN&&t!==TT.FLOOR&&t!==TT.DOOR){
      return {x:c*TILE+TILE/2,y:r*TILE+TILE/2};
    }
  }
  return randomPass(map,mode);
}
`;
  const idx=sv.indexOf('function reward()');
  if(idx>=0){sv=sv.slice(0,idx)+helper+'\n'+sv.slice(idx); console.log('Inserted server randomPassNearFix33 helper.'); serverChanged=true;}
  else console.log('server.cjs: reward anchor not found for helper.');
}

// Replace warning position choice. Existing line in pasted server:
// const wrp=randomPass(map,mode); m.respawnX=wrp.x; ... broadcast(...)
if(!sv.includes('FIX33_VISIBLE_RESPAWN_WARNING_POS')){
  const old="const wrp=randomPass(map,mode); m.respawnX=wrp.x; m.respawnY=wrp.y; broadcast({type:'spawnWarning',id:m.id,x:m.respawnX,y:m.respawnY,ms:3000},null); // FIX30_RESPAWN_POS_WARNING";
  const neu="const nearP=nearest(m).p || Array.from(players.values()).find(p=>(p.mode||'field')===mode); const wrp=nearP?randomPassNearFix33(map,mode,nearP.x,nearP.y):randomPass(map,mode); m.respawnX=wrp.x; m.respawnY=wrp.y; broadcast({type:'spawnWarning',id:m.id,x:m.respawnX,y:m.respawnY,ms:4200,mode:m.mode||mode},null); // FIX33_VISIBLE_RESPAWN_WARNING_POS";
  if(sv.includes(old)){sv=sv.replace(old,neu); console.log('Patched server spawnWarning to appear near dungeon player.'); serverChanged=true;}
  else {
    // fallback regex
    const re=/const wrp=randomPass\(map,mode\);\s*m\.respawnX=wrp\.x;\s*m\.respawnY=wrp\.y;\s*broadcast\(\{type:'spawnWarning',id:m\.id,x:m\.respawnX,y:m\.respawnY,ms:3000\},null\);[^\n]*/;
    if(re.test(sv)){sv=sv.replace(re,neu); console.log('Patched server spawnWarning by regex.'); serverChanged=true;}
    else console.log('server.cjs: spawnWarning position anchor not found.');
  }
}

fs.writeFileSync(serverPath,sv,'utf8');
console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');
console.log('Done.');
