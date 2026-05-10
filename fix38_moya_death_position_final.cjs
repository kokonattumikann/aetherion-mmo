// fix38_moya_death_position_final.cjs
// Final practical moya fix:
// - Client: draw real spawnWarnings after floatingTexts (same visible layer as debug moya).
// - Server: when a dungeon monster dies, create a spawnWarning at the monster's death position immediately.
// - Server: include active spawnWarnings in state packets until respawn.
// This avoids off-screen random warning positions and one-shot event misses.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}

// ================= App.jsx =================
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:', appPath); process.exit(1); }
backup(appPath,'fix38');
let s=decode(fs.readFileSync(appPath,'utf8'));
let appChanged=false;

// Remove forced debug moya blocks if any are still present.
const debugBlocks = [
  /\n\s*\/\/ ===== FIX35_FORCE_MOYA_DEBUG[\s\S]*?\/\/ ===== FIX35_FORCE_MOYA_DEBUG =====\s*/g,
  /\n\s*\{\s*const mx = p\.x - cam\.x \+ 80;[\s\S]*?ctx\.restore\(\);\s*\}\s*/g,
];
for(const re of debugBlocks){ if(re.test(s)){ s=s.replace(re,'\n'); appChanged=true; console.log('Removed debug moya block.'); } }

// Add reliable real moya render after floating texts. This is the layer confirmed visible.
if(!s.includes('FIX38_REAL_MOYA_AFTER_FLOATING_TEXTS')){
const render=`

  // FIX38_REAL_MOYA_AFTER_FLOATING_TEXTS
  if (s.spawnWarnings && s.spawnWarnings.length) {
    const nowFix38 = Date.now();
    s.spawnWarnings = s.spawnWarnings.filter((w) => w.until > nowFix38);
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
const exactEnd=`ctx.globalAlpha = 1;
  });`;
const idx=s.indexOf(exactEnd);
if(idx>=0){ s=s.slice(0,idx+exactEnd.length)+render+s.slice(idx+exactEnd.length); appChanged=true; console.log('Inserted real moya render after floatingTexts.'); }
else console.log('Could not find floatingTexts block end.');
}

// Ensure spawnWarnings from state are applied. If multiple old handlers exist, this one is harmless and wins on each state tick.
if(!s.includes('FIX38_APPLY_SPAWN_WARNINGS_STATE')){
const anchor='st.serverWorld = { ...(st.serverWorld || {}), ...msg };';
const insert=`st.serverWorld = { ...(st.serverWorld || {}), ...msg };
  // FIX38_APPLY_SPAWN_WARNINGS_STATE
  if (Array.isArray(msg.spawnWarnings)) {
    const nowFix38 = Date.now();
    st.spawnWarnings = msg.spawnWarnings
      .filter((w) => (w.mode || st.mode || "dungeon") === (st.mode || "field"))
      .map((w) => ({ id: w.id, x: w.x, y: w.y, until: nowFix38 + (w.ms || Math.max(500, (w.until || nowFix38) - nowFix38)) }));
  }`;
if(s.includes(anchor)){ s=s.replace(anchor,insert); appChanged=true; console.log('Inserted state spawnWarnings apply.'); }
else console.log('applyServerWorld anchor not found; direct spawnWarning event handler may still work.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(appChanged?'App.jsx patched.':'App.jsx: no changes or already applied.');

// ================= server.cjs =================
if(!fs.existsSync(serverPath)){ console.log('server.cjs not found; skipped server patch.'); console.log('Done.'); process.exit(0); }
backup(serverPath,'fix38');
let sv=fs.readFileSync(serverPath,'utf8');
let serverChanged=false;

// Add spawnWarnings store.
if(!sv.includes('const spawnWarnings=[];')){
  const anchor="const dungeonChests=spawnChests('dc_',8,DUNGEON.map,'dungeon');";
  if(sv.includes(anchor)){ sv=sv.replace(anchor, anchor+'\nconst spawnWarnings=[];'); serverChanged=true; console.log('Added server spawnWarnings store.'); }
  else console.log('server dungeonChests anchor not found.');
}

// Include spawnWarnings in world() state snapshots.
if(!sv.includes('spawnWarnings:spawnWarnings.filter')){
  const re=/function world\(\)\{return\{fieldMonsters,dungeonMap:DUNGEON\.map,dungeonEntry:\{x:DUNGEON\.entry\.cx,y:DUNGEON\.entry\.cy\},dungeonExit:\{x:DUNGEON\.exit\.cx,y:DUNGEON\.exit\.cy\},dungeonMonsters,fieldChests,dungeonChests\}\}/;
  const repl="function world(){const now=Date.now();return{fieldMonsters,dungeonMap:DUNGEON.map,dungeonEntry:{x:DUNGEON.entry.cx,y:DUNGEON.entry.cy},dungeonExit:{x:DUNGEON.exit.cx,y:DUNGEON.exit.cy},dungeonMonsters,fieldChests,dungeonChests,spawnWarnings:spawnWarnings.filter(w=>(w.until||0)>now)}}";
  if(re.test(sv)){ sv=sv.replace(re,repl); serverChanged=true; console.log('Added spawnWarnings to world().'); }
  else console.log('world() pattern not found.');
}

// Clean old warnings in state tick.
if(!sv.includes('FIX38_CLEAN_SPAWN_WARNINGS')){
  const anchor='const now=Date.now();for(const[id,p]of players.entries())';
  if(sv.includes(anchor)){ sv=sv.replace(anchor,"const now=Date.now(); for(let i=spawnWarnings.length-1;i>=0;i--){ if((spawnWarnings[i].until||0)<=now) spawnWarnings.splice(i,1); } // FIX38_CLEAN_SPAWN_WARNINGS\nfor(const[id,p]of players.entries())"); serverChanged=true; console.log('Added spawnWarnings cleanup.'); }
  else if(!sv.includes('FIX34_CLEAN_SPAWN_WARNINGS') && !sv.includes('FIX37_CLEAN_SPAWN_WARNINGS')) console.log('state tick cleanup anchor not found.');
}

// Force real moya at monster death position for dungeon monsters. This is deliberately visible because the player killed it there.
if(!sv.includes('FIX38_DUNGEON_DEATH_MOYA_AT_DEATH_POS')){
  // Patch old simple line or expanded fix37 block by injecting immediately after m.alive=false;
  const killAlive='m.alive=false;';
  const inject=`m.alive=false;
        // FIX38_DUNGEON_DEATH_MOYA_AT_DEATH_POS
        if(m.mode==='dungeon'){
          m.respawnAt=Date.now()+35000;
          m.respawnX=m.x; m.respawnY=m.y; m.warnedRespawn=true;
          const sw={type:'spawnWarning',id:m.id,x:m.x,y:m.y,ms:35000,mode:'dungeon',until:Date.now()+35000};
          spawnWarnings.push(sw);
          broadcast(sw,null);
        }`;
  const idx=sv.indexOf(killAlive);
  if(idx>=0){ sv=sv.replace(killAlive,inject); serverChanged=true; console.log('Injected dungeon death moya at death position.'); }
  else console.log('Could not find m.alive=false; in server kill block.');
}

// Remove duplicate old one-line dungeon respawnAt after our injected block if present nearby.
sv=sv.replace(/\n\s*if\(m\.mode==='dungeon'\) m\.respawnAt=Date\.now\(\)\+35000;/g,'');

// Ensure respawn uses stored position.
if(!sv.includes('FIX38_RESPAWN_USES_STORED_WARNING_POS')){
  const old='const rp=(m.respawnX&&m.respawnY)?{x:m.respawnX,y:m.respawnY}:randomPass(map,mode);\n        m.x=rp.x; m.y=rp.y; m.tx=rp.x; m.ty=rp.y; m.respawnX=0; m.respawnY=0;';
  const repl='const rp=(m.respawnX&&m.respawnY)?{x:m.respawnX,y:m.respawnY}:randomPass(map,mode);\n        m.x=rp.x; m.y=rp.y; m.tx=rp.x; m.ty=rp.y; m.respawnX=0; m.respawnY=0; /* FIX38_RESPAWN_USES_STORED_WARNING_POS */';
  if(sv.includes(old)){ sv=sv.replace(old,repl); serverChanged=true; console.log('Marked respawn uses stored warning position.'); }
}

fs.writeFileSync(serverPath,sv,'utf8');
console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');
console.log('Done.');
