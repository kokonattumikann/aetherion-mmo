// fix34_spawn_warning_state_sync.cjs
// Makes "もや..." reliable by syncing active spawn warnings in the regular server state packet.
// Why: one-time spawnWarning websocket events can be missed or filtered; state sync is sent every 250ms.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}

// ===== server.cjs =====
if(!fs.existsSync(serverPath)){ console.error('server.cjs not found:', serverPath); process.exit(1); }
backup(serverPath,'fix34');
let sv=fs.readFileSync(serverPath,'utf8');
let serverChanged=false;

// 1) Add active spawn warning store.
if(!sv.includes('const spawnWarnings=[];')){
  const anchor="const dungeonChests=spawnChests('dc_',8,DUNGEON.map,'dungeon');";
  if(sv.includes(anchor)){
    sv=sv.replace(anchor, anchor+"\nconst spawnWarnings=[];");
    console.log('Added server spawnWarnings store.');
    serverChanged=true;
  } else console.log('Could not find dungeonChests anchor.');
}

// 2) Include active spawn warnings in world() snapshots.
if(!sv.includes('spawnWarnings:spawnWarnings.filter')){
  const old="function world(){return{fieldMonsters,dungeonMap:DUNGEON.map,dungeonEntry:{x:DUNGEON.entry.cx,y:DUNGEON.entry.cy},dungeonExit:{x:DUNGEON.exit.cx,y:DUNGEON.exit.cy},dungeonMonsters,fieldChests,dungeonChests}}";
  const neu="function world(){const now=Date.now();return{fieldMonsters,dungeonMap:DUNGEON.map,dungeonEntry:{x:DUNGEON.entry.cx,y:DUNGEON.entry.cy},dungeonExit:{x:DUNGEON.exit.cx,y:DUNGEON.exit.cy},dungeonMonsters,fieldChests,dungeonChests,spawnWarnings:spawnWarnings.filter(w=>(w.until||0)>now)}}";
  if(sv.includes(old)){
    sv=sv.replace(old,neu);
    console.log('Added spawnWarnings to world snapshot.');
    serverChanged=true;
  } else console.log('world() exact anchor not found.');
}

// 3) Store warning when broadcasting it. Patch both fix30/fix33 forms.
if(!sv.includes('FIX34_STORE_SPAWN_WARNING')){
  const warningLineRegex=/broadcast\(\{type:'spawnWarning',id:m\.id,x:m\.respawnX,y:m\.respawnY,ms:(\d+),mode:m\.mode\|\|mode\},null\);\s*\/\/ FIX33_VISIBLE_RESPAWN_WARNING_POS/;
  if(warningLineRegex.test(sv)){
    sv=sv.replace(warningLineRegex, (m, ms)=>`const sw={type:'spawnWarning',id:m.id,x:m.respawnX,y:m.respawnY,ms:${ms},mode:m.mode||mode,until:Date.now()+${ms}}; spawnWarnings.push(sw); broadcast(sw,null); // FIX34_STORE_SPAWN_WARNING`);
    console.log('Stored spawnWarning from fix33 line.');
    serverChanged=true;
  } else {
    const warningLineRegex2=/broadcast\(\{type:'spawnWarning',id:m\.id,x:m\.respawnX,y:m\.respawnY,ms:(\d+)\},null\);\s*\/\/ FIX30_RESPAWN_POS_WARNING/;
    if(warningLineRegex2.test(sv)){
      sv=sv.replace(warningLineRegex2, (m, ms)=>`const sw={type:'spawnWarning',id:m.id,x:m.respawnX,y:m.respawnY,ms:${ms},mode:m.mode||mode,until:Date.now()+${ms}}; spawnWarnings.push(sw); broadcast(sw,null); // FIX34_STORE_SPAWN_WARNING`);
      console.log('Stored spawnWarning from fix30 line.');
      serverChanged=true;
    } else console.log('spawnWarning broadcast line not found for storage patch.');
  }
}

// 4) Clean old warnings periodically inside state tick.
if(!sv.includes('FIX34_CLEAN_SPAWN_WARNINGS')){
  const tickAnchor="const now=Date.now();for(const[id,p]of players.entries())";
  if(sv.includes(tickAnchor)){
    sv=sv.replace(tickAnchor,"const now=Date.now(); for(let i=spawnWarnings.length-1;i>=0;i--){ if((spawnWarnings[i].until||0)<=now) spawnWarnings.splice(i,1); } // FIX34_CLEAN_SPAWN_WARNINGS\nfor(const[id,p]of players.entries())");
    console.log('Added spawn warning cleanup in state tick.');
    serverChanged=true;
  } else console.log('state tick cleanup anchor not found.');
}

fs.writeFileSync(serverPath,sv,'utf8');
console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');

// ===== App.jsx =====
if(!fs.existsSync(appPath)){ console.log('App.jsx not found; skipped client patch.'); console.log('Done.'); process.exit(0); }
backup(appPath,'fix34');
let s=decode(fs.readFileSync(appPath,'utf8'));
let appChanged=false;

// 5) Apply spawnWarnings arrays received through welcome/state snapshots.
if(!s.includes('FIX34_APPLY_SPAWN_WARNINGS_STATE')){
  const anchor='st.serverWorld = { ...(st.serverWorld || {}), ...msg };';
  const insert=`st.serverWorld = { ...(st.serverWorld || {}), ...msg };
  // FIX34_APPLY_SPAWN_WARNINGS_STATE
  if (Array.isArray(msg.spawnWarnings)) {
    st.spawnWarnings = msg.spawnWarnings
      .filter((w) => (w.mode || st.mode || "dungeon") === (st.mode || "field"))
      .map((w) => ({ id: w.id, x: w.x, y: w.y, until: Date.now() + (w.ms || Math.max(500, (w.until || Date.now()) - Date.now())) }));
  }`;
  if(s.includes(anchor)){
    s=s.replace(anchor,insert);
    console.log('Added client state snapshot spawnWarning apply.');
    appChanged=true;
  } else console.log('applyServerWorld serverWorld anchor not found.');
}

// 6) If render missing, add robust render before monsters.
if(!s.includes('FIX34_SPAWN_WARNING_RENDER')){
  const render=`  // FIX34_SPAWN_WARNING_RENDER
  if (s.spawnWarnings) {
    const nowFix34 = Date.now();
    s.spawnWarnings = s.spawnWarnings.filter((w) => w.until > nowFix34);
    s.spawnWarnings.forEach((w) => {
      const x = w.x - cam.x;
      const y = w.y - cam.y;
      if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
      const pulse = 0.60 + Math.sin(s.tick * 0.25) * 0.25;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = "rgba(168,85,247,0.42)";
      ctx.beginPath(); ctx.ellipse(x, y + 8, TILE * 0.65, TILE * 0.30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(216,180,254,0.95)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, TILE * 0.38 + Math.sin(s.tick * 0.18) * 5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(0,0,0,0.8)";
      ctx.lineWidth = 4;
      ctx.strokeText("もや...", x, y - 24);
      ctx.fillText("もや...", x, y - 24);
      ctx.restore();
    });
  }

`;
  const anchor='  // monsters\n  s.monsters.forEach((m) => {';
  if(s.includes(anchor)){
    s=s.replace(anchor,render+anchor);
    console.log('Added client spawnWarning render.');
    appChanged=true;
  } else console.log('monster render anchor not found for fix34 render.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(appChanged?'App.jsx patched.':'App.jsx: no changes or already applied.');
console.log('Done.');
