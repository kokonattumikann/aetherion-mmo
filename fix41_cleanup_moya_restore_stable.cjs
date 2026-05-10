// fix41_cleanup_moya_restore_stable.cjs
// Restores a stable version by removing all moya/spawnWarning debug/render/state code.
// Also disables dungeon monster auto-respawn for now to avoid freeze/gameover regressions.
// Keeps: multiplayer sync, dungeon sync, chests, weapon system, mobile chat/UI, skill projectile sync.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
function removeMarkedBlock(src, marker){
  let changed=false;
  while(src.includes(marker)){
    const mi=src.indexOf(marker);
    let start=src.lastIndexOf('\n', mi); if(start<0) start=0;
    const nextMarkers=[
      '\n  // monsters','\n  // floating texts','\n  // particles','\n  // other players','\n  // player','\n  // projectiles',
      '\n      if (msg.type ===','\n      // ONLINE','\n      // SERVER','\n    }','\n  }'
    ];
    const candidates=[];
    for(const nm of nextMarkers){ const x=src.indexOf(nm, mi+marker.length); if(x>mi) candidates.push(x); }
    let end=candidates.length?Math.min(...candidates):-1;
    if(end<0){
      const maxEnd=Math.min(src.length, mi+4500);
      const blank=src.indexOf('\n\n', mi+marker.length);
      end=(blank>mi && blank<maxEnd)?blank:maxEnd;
    }
    src=src.slice(0,start)+'\n'+src.slice(end);
    changed=true;
  }
  return {src,changed};
}

// ================= App.jsx cleanup =================
if(fs.existsSync(appPath)){
  backup(appPath,'fix41');
  let s=decode(fs.readFileSync(appPath,'utf8'));
  let appChanged=false;

  const markers=[
    'FIX28_ITEM_DROP_RECEIVE', // keep itemDrop? no, this block may include spawnWarning too; we'll re-add itemDrop later if needed
    'FIX28_SPAWN_WARNING_RENDER',
    'FIX32_SPAWN_WARNING_RENDER',
    'FIX33_SPAWN_WARNING_RECEIVE',
    'FIX33_SPAWN_WARNING_RENDER',
    'FIX34_APPLY_SPAWN_WARNINGS_STATE',
    'FIX34_SPAWN_WARNING_RENDER',
    'FIX35_FORCE_MOYA_DEBUG',
    'FIX36_APPLY_SPAWN_WARNINGS_STATE',
    'FIX36_REAL_MOYA_AFTER_FLOATING_TEXTS',
    'FIX37_APPLY_SPAWN_WARNINGS_STATE',
    'FIX37_REAL_MOYA_AFTER_FLOATING_TEXTS',
    'FIX38_APPLY_SPAWN_WARNINGS_STATE',
    'FIX38_REAL_MOYA_AFTER_FLOATING_TEXTS',
    'FIX39_APPLY_SPAWN_WARNINGS_STATE',
    'FIX39_REAL_MOYA_AFTER_FLOATING_TEXTS',
    'FIX40_APPLY_SPAWN_WARNINGS_STATE',
    'FIX40_REAL_MOYA_IN_RENDER_AFTER_FLOATING_TEXTS'
  ];
  for(const marker of markers){
    const r=removeMarkedBlock(s, marker);
    if(r.changed){ s=r.src; appChanged=true; console.log('App.jsx: removed marker block:', marker); }
  }

  // Remove any remaining forced moya manually pasted block around p.x-cam.x+80.
  s=s.replace(/\n\s*\{\s*const mx = p\.x - cam\.x \+ 80;[\s\S]*?ctx\.restore\(\);\s*\}\s*/g, (m)=>{appChanged=true; console.log('App.jsx: removed forced player-right moya block.'); return '\n';});

  // Remove simple spawnWarning receive blocks if any remain.
  s=s.replace(/\n\s*if \(msg\.type === "spawnWarning" && st\) \{[\s\S]*?\n\s*\}\s*(?=\n\s*if \(msg\.type|\n\s*\/\/|\n\s*\})/g, (m)=>{appChanged=true; console.log('App.jsx: removed leftover spawnWarning receive block.'); return '\n';});

  fs.writeFileSync(appPath,s,'utf8');
  console.log(appChanged?'App.jsx restored/cleaned.':'App.jsx: no moya cleanup needed.');
}else console.log('App.jsx not found; skipped App cleanup.');

// ================= server.cjs cleanup =================
if(fs.existsSync(serverPath)){
  backup(serverPath,'fix41');
  let sv=fs.readFileSync(serverPath,'utf8');
  let serverChanged=false;

  // Remove spawnWarnings store.
  if(sv.includes('const spawnWarnings=[];')){ sv=sv.replace(/\n?const spawnWarnings=\[\];/g,''); serverChanged=true; console.log('server.cjs: removed spawnWarnings store.'); }

  // Restore world() without spawnWarnings.
  sv=sv.replace(/function world\(\)\{const now=Date\.now\(\);return\{fieldMonsters,dungeonMap:DUNGEON\.map,dungeonEntry:\{x:DUNGEON\.entry\.cx,y:DUNGEON\.entry\.cy\},dungeonExit:\{x:DUNGEON\.exit\.cx,y:DUNGEON\.exit\.cy\},dungeonMonsters,fieldChests,dungeonChests,spawnWarnings:spawnWarnings\.filter\(w=>\(w\.until\|\|0\)>now\)\}\}/g,
    ()=>{serverChanged=true; console.log('server.cjs: restored world() without spawnWarnings.'); return "function world(){return{fieldMonsters,dungeonMap:DUNGEON.map,dungeonEntry:{x:DUNGEON.entry.cx,y:DUNGEON.entry.cy},dungeonExit:{x:DUNGEON.exit.cx,y:DUNGEON.exit.cy},dungeonMonsters,fieldChests,dungeonChests}}";});

  // Remove dead-monster respawn handling branch content; keep dead monsters dead.
  // Replace the complex dead block with a simple continue.
  sv=sv.replace(/if\(!m\.alive\)\{[\s\S]*?\}\s*const np=nearest\(m\);/g, (m)=>{serverChanged=true; console.log('server.cjs: simplified dead monster handling.'); return 'if(!m.alive) continue;const np=nearest(m);';});

  // Remove all death moya blocks and respawnAt assignment on kill.
  sv=sv.replace(/\n\s*\/\/ FIX38_DUNGEON_DEATH_MOYA_AT_DEATH_POS[\s\S]*?broadcast\(sw,null\);\s*\n\s*\}/g, (m)=>{serverChanged=true; console.log('server.cjs: removed FIX38 death moya block.'); return '';});
  sv=sv.replace(/\n\s*\/\/ FIX37_DEATH_CREATES_VISIBLE_MOYA[\s\S]*?broadcast\(sw,null\);\s*\n\s*\}/g, (m)=>{serverChanged=true; console.log('server.cjs: removed FIX37 death moya block.'); return '';});
  sv=sv.replace(/\n\s*if\(m\.mode==='dungeon'\) m\.respawnAt=Date\.now\(\)\+35000;/g, (m)=>{serverChanged=true; console.log('server.cjs: removed respawnAt assignment.'); return '';});

  // Remove spawnWarnings cleanup from state tick.
  sv=sv.replace(/const now=Date\.now\(\);\s*for\(let i=spawnWarnings\.length-1;i>=0;i--\)\{ if\(\(spawnWarnings\[i\]\.until\|\|0\)<=now\) spawnWarnings\.splice\(i,1\); \}\s*\/\/ FIX(?:34|37|38|40)_CLEAN_SPAWN_WARNINGS\s*\n?/g,
    ()=>{serverChanged=true; console.log('server.cjs: removed spawnWarnings cleanup.'); return 'const now=Date.now();';});

  fs.writeFileSync(serverPath,sv,'utf8');
  console.log(serverChanged?'server.cjs restored/cleaned.':'server.cjs: no moya cleanup needed.');
}else console.log('server.cjs not found; skipped server cleanup.');
console.log('Done.');
