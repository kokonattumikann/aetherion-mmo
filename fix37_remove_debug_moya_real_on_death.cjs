// fix37_remove_debug_moya_real_on_death.cjs
// Fixes current moya situation:
// - Removes the forced debug moya that stays at the player's right side.
// - Makes real respawn moya start immediately when a dungeon monster dies.
// - Stores spawnWarnings in server state packets so clients do not miss the warning.
// - Draws real spawnWarnings after floating texts, the proven visible render layer.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}

// ===== App.jsx =====
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:', appPath); process.exit(1); }
backup(appPath,'fix37');
let s=decode(fs.readFileSync(appPath,'utf8'));
let appChanged=false;

// 1) Remove all forced/debug moya blocks, including manually pasted variants.
const debugPatterns = [
  /\n\s*\/\/ ===== FIX35_FORCE_MOYA_DEBUG[\s\S]*?\/\/ ===== FIX35_FORCE_MOYA_DEBUG =====\s*/g,
  /\n\s*\/\/ ===== FIX35_FORCE_MOYA_DEBUG \(CORRECT\) =====[\s\S]*?\/\/ ===== FIX35_FORCE_MOYA_DEBUG =====\s*/g,
  /\n\s*\/\/ Debug: force-visible moya near the player\.[\s\S]*?ctx\.restore\(\);\s*/g,
];
for(const re of debugPatterns){
  if(re.test(s)){ s=s.replace(re,'\n'); appChanged=true; }
}
// Extra surgical removal: if a pasted debug block remains around player-right mx/my, remove that block.
const surgical = /\n\s*\{\s*const mx = p\.x - cam\.x \+ 80;[\s\S]*?ctx\.restore\(\);\s*\}\s*/g;
if(surgical.test(s)){ s=s.replace(surgical,'\n'); appChanged=true; console.log('Removed lingering forced player-right moya block.'); }

// 2) Remove older real moya render blocks before adding one final copy.
const oldRealRe=/\n\s*\/\/ FIX(?:32|33|34|36)_.*?MOYA.*?[\s\S]*?(?=\n\s*\/\/ monsters|\n\s*\/\/ floating texts|\n\s*\/\/ other players)/g;
// This regex is intentionally conservative-ish; if it misses old blocks, duplicate renders are harmless except visual intensity.
if(oldRealRe.test(s)){ s=s.replace(oldRealRe,'\n'); appChanged=true; }

// 3) Ensure spawnWarnings from state snapshots are applied in applyServerWorld.
if(!s.includes('FIX37_APPLY_SPAWN_WARNINGS_STATE')){
  const anchor='st.serverWorld = { ...(st.serverWorld || {}), ...msg };';
  const insert=`st.serverWorld = { ...(st.serverWorld || {}), ...msg };
  // FIX37_APPLY_SPAWN_WARNINGS_STATE
  if (Array.isArray(msg.spawnWarnings)) {
    const now = Date.now();
    st.spawnWarnings = msg.spawnWarnings
      .filter((w) => (w.mode || st.mode || "dungeon") === (st.mode || "field"))
      .map((w) => ({ id: w.id, x: w.x, y: w.y, until: now + (w.ms || Math.max(500, (w.until || now) - now)) }));
  }`;
  if(s.includes(anchor)){ s=s.replace(anchor,insert); appChanged=true; console.log('Added spawnWarnings state apply.'); }
  else console.log('Client applyServerWorld anchor not found.');
}

// 4) Add final real render after floatingTexts block, if not already there.
if(!s.includes('FIX37_REAL_MOYA_AFTER_FLOATING_TEXTS')){
const render=`

  // FIX37_REAL_MOYA_AFTER_FLOATING_TEXTS
  if (s.spawnWarnings) {
    const nowFix37 = Date.now();
    s.spawnWarnings = s.spawnWarnings.filter((w) => w.until > nowFix37);
    s.spawnWarnings.forEach((w) => {
      const mx = w.x - cam.x;
      const my = w.y - cam.y;
      if (mx < -TILE || mx > BASE_W + TILE || my < -TILE || my > BASE_H + TILE) return;
      const pulse = 0.6 + Math.sin(s.tick * 0.25) * 0.25;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = "rgba(168,85,247,0.45)";
      ctx.beginPath();
      ctx.ellipse(mx, my + 10, TILE * 0.7, TILE * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(216,180,254,0.95)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(mx, my, TILE * 0.4 + Math.sin(s.tick * 0.18) * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "rgba(0,0,0,0.8)";
      ctx.lineWidth = 4;
      ctx.strokeText("もや...", mx, my - 26);
      ctx.fillText("もや...", mx, my - 26);
      ctx.restore();
    });
  }
`;
  const ftEnd=`ctx.globalAlpha = 1;
  });`;
  const idx=s.indexOf(ftEnd);
  if(idx>=0){ s=s.slice(0,idx+ftEnd.length)+render+s.slice(idx+ftEnd.length); appChanged=true; console.log('Inserted final real moya render after floatingTexts.'); }
  else console.log('floatingTexts block end not found.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(appChanged?'App.jsx patched.':'App.jsx: no changes or already applied.');

// ===== server.cjs =====
if(!fs.existsSync(serverPath)){ console.log('server.cjs not found; skipped server patch.'); console.log('Done.'); process.exit(0); }
backup(serverPath,'fix37');
let sv=fs.readFileSync(serverPath,'utf8');
let serverChanged=false;

// 5) Add spawnWarnings store if missing.
if(!sv.includes('const spawnWarnings=[];')){
  const anchor="const dungeonChests=spawnChests('dc_',8,DUNGEON.map,'dungeon');";
  if(sv.includes(anchor)){ sv=sv.replace(anchor, anchor+'\nconst spawnWarnings=[];'); serverChanged=true; console.log('Added server spawnWarnings store.'); }
  else console.log('server dungeonChests anchor not found.');
}

// 6) Ensure world() includes spawnWarnings.
if(!sv.includes('spawnWarnings:spawnWarnings.filter')){
  const old="function world(){return{fieldMonsters,dungeonMap:DUNGEON.map,dungeonEntry:{x:DUNGEON.entry.cx,y:DUNGEON.entry.cy},dungeonExit:{x:DUNGEON.exit.cx,y:DUNGEON.exit.cy},dungeonMonsters,fieldChests,dungeonChests}}";
  const neu="function world(){const now=Date.now();return{fieldMonsters,dungeonMap:DUNGEON.map,dungeonEntry:{x:DUNGEON.entry.cx,y:DUNGEON.entry.cy},dungeonExit:{x:DUNGEON.exit.cx,y:DUNGEON.exit.cy},dungeonMonsters,fieldChests,dungeonChests,spawnWarnings:spawnWarnings.filter(w=>(w.until||0)>now)}}";
  if(sv.includes(old)){ sv=sv.replace(old,neu); serverChanged=true; console.log('Added spawnWarnings to world().'); }
  else console.log('server world() anchor not found.');
}

// 7) On dungeon monster death, immediately decide respawn position, store/broadcast warning for whole respawn duration.
if(!sv.includes('FIX37_DEATH_CREATES_VISIBLE_MOYA')){
  const old="if(m.mode==='dungeon') m.respawnAt=Date.now()+35000;";
  const neu=`if(m.mode==='dungeon') {
          // FIX37_DEATH_CREATES_VISIBLE_MOYA
          m.respawnAt=Date.now()+35000;
          const nearP=players.get(id) || nearest(m).p || Array.from(players.values()).find(p=>(p.mode||'field')==='dungeon');
          const wrp=(typeof randomPassNearFix33==='function' && nearP)?randomPassNearFix33(DUNGEON.map,'dungeon',nearP.x,nearP.y):randomPass(DUNGEON.map,'dungeon');
          m.respawnX=wrp.x; m.respawnY=wrp.y; m.warnedRespawn=true;
          const sw={type:'spawnWarning',id:m.id,x:m.respawnX,y:m.respawnY,ms:35000,mode:'dungeon',until:Date.now()+35000};
          spawnWarnings.push(sw);
          broadcast(sw,null);
        }`;
  if(sv.includes(old)){ sv=sv.replace(old,neu); serverChanged=true; console.log('Patched dungeon monster death to create visible moya immediately.'); }
  else console.log('dungeon death respawnAt anchor not found.');
}

// 8) Ensure respawn uses stored position and resets flags.
if(!sv.includes('FIX37_RESPAWN_USES_STORED_MOYA_POS')){
  const old="const rp=(m.respawnX&&m.respawnY)?{x:m.respawnX,y:m.respawnY}:randomPass(map,mode);\n        m.x=rp.x; m.y=rp.y; m.tx=rp.x; m.ty=rp.y; m.respawnX=0; m.respawnY=0;";
  const neu="const rp=(m.respawnX&&m.respawnY)?{x:m.respawnX,y:m.respawnY}:randomPass(map,mode);\n        m.x=rp.x; m.y=rp.y; m.tx=rp.x; m.ty=rp.y; m.respawnX=0; m.respawnY=0; /* FIX37_RESPAWN_USES_STORED_MOYA_POS */";
  if(sv.includes(old)){ sv=sv.replace(old,neu); serverChanged=true; console.log('Marked respawn stored position usage.'); }
}

// 9) Cleanup expired warnings in state tick, if missing.
if(!sv.includes('FIX37_CLEAN_SPAWN_WARNINGS')){
  const anchor="const now=Date.now();for(const[id,p]of players.entries())";
  if(sv.includes(anchor)){ sv=sv.replace(anchor,"const now=Date.now(); for(let i=spawnWarnings.length-1;i>=0;i--){ if((spawnWarnings[i].until||0)<=now) spawnWarnings.splice(i,1); } // FIX37_CLEAN_SPAWN_WARNINGS\nfor(const[id,p]of players.entries())"); serverChanged=true; console.log('Added spawnWarnings cleanup.'); }
  else if(!sv.includes('FIX34_CLEAN_SPAWN_WARNINGS')) console.log('state tick cleanup anchor not found.');
}

fs.writeFileSync(serverPath,sv,'utf8');
console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');
console.log('Done.');
