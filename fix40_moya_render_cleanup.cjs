// fix40_moya_render_cleanup.cjs
// Fixes the current crash/freeze caused by moya drawing code being inserted inside update().
// - Removes spawnWarning drawing blocks from update()/wrong places.
// - Inserts the real moya render only inside render(ctx), after floating texts.
// - Cleans duplicate server-side spawnWarning creation blocks.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
function removeBlocksByMarker(src, marker){
  let changed=false;
  while(src.includes(marker)){
    const mi=src.indexOf(marker);
    let start=src.lastIndexOf('\n', mi);
    if(start<0) start=0;
    // Find the nearest following "\n  }" or "\n}" after the block; for our inserted blocks, next marker boundary is enough.
    const candidates=[];
    const nextFloating=src.indexOf('\n  // floating texts', mi+marker.length);
    const nextMonsters=src.indexOf('\n  // monsters', mi+marker.length);
    const nextOther=src.indexOf('\n  // other players', mi+marker.length);
    const nextProjectiles=src.indexOf('\n  // projectiles', mi+marker.length);
    const nextPlayer=src.indexOf('\n  // player', mi+marker.length);
    for(const x of [nextFloating,nextMonsters,nextOther,nextProjectiles,nextPlayer]) if(x>mi) candidates.push(x);
    let end = candidates.length ? Math.min(...candidates) : -1;
    if(end<0){
      // fallback: remove until two blank lines or 2500 chars
      const maxEnd=Math.min(src.length, mi+3500);
      const blank=src.indexOf('\n\n', mi+marker.length);
      end=(blank>mi && blank<maxEnd)?blank:maxEnd;
    }
    src=src.slice(0,start)+"\n"+src.slice(end);
    changed=true;
  }
  return {src,changed};
}

// ================= App.jsx =================
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:', appPath); process.exit(1); }
backup(appPath,'fix40');
let s=decode(fs.readFileSync(appPath,'utf8'));
let appChanged=false;

// 1) Remove wrongly inserted moya render blocks from update() and any old location.
for(const marker of [
  'FIX39_REAL_MOYA_AFTER_FLOATING_TEXTS',
  'FIX38_REAL_MOYA_AFTER_FLOATING_TEXTS',
  'FIX37_REAL_MOYA_AFTER_FLOATING_TEXTS',
  'FIX36_REAL_MOYA_AFTER_FLOATING_TEXTS',
  'FIX34_SPAWN_WARNING_RENDER',
  'FIX33_SPAWN_WARNING_RENDER',
  'FIX32_SPAWN_WARNING_RENDER',
  'FIX28_SPAWN_WARNING_RENDER',
  'FIX35_FORCE_MOYA_DEBUG'
]){
  const r=removeBlocksByMarker(s, marker);
  if(r.changed){ s=r.src; appChanged=true; console.log('Removed old/wrong block:', marker); }
}

// Extra remove if manual debug block remains around player-right mx/my.
s=s.replace(/\n\s*\{\s*const mx = p\.x - cam\.x \+ 80;[\s\S]*?ctx\.restore\(\);\s*\}\s*/g, (m)=>{appChanged=true; console.log('Removed manual forced moya block.'); return '\n';});

// 2) Ensure state snapshot spawnWarnings are applied.
if(!s.includes('FIX40_APPLY_SPAWN_WARNINGS_STATE')){
  const anchor='st.serverWorld = { ...(st.serverWorld || {}), ...msg };';
  const insert=`st.serverWorld = { ...(st.serverWorld || {}), ...msg };
  // FIX40_APPLY_SPAWN_WARNINGS_STATE
  if (Array.isArray(msg.spawnWarnings)) {
    const nowFix40 = Date.now();
    st.spawnWarnings = msg.spawnWarnings
      .filter((w) => (w.mode || st.mode || "dungeon") === (st.mode || "field"))
      .filter((w) => typeof w.x === "number" && typeof w.y === "number")
      .map((w) => ({ id: w.id, x: w.x, y: w.y, until: nowFix40 + (w.ms || Math.max(500, (w.until || nowFix40) - nowFix40)) }));
  }`;
  if(s.includes(anchor)){ s=s.replace(anchor,insert); appChanged=true; console.log('Inserted spawnWarnings state apply.'); }
  else console.log('Warning: applyServerWorld anchor not found.');
}

// 3) Insert real moya render specifically inside render(ctx), after render's floatingTexts.forEach.
if(!s.includes('FIX40_REAL_MOYA_IN_RENDER_AFTER_FLOATING_TEXTS')){
  const renderStart=s.indexOf('function render(ctx)');
  if(renderStart<0){ console.error('function render(ctx) not found.'); process.exit(2); }
  const marker='s.floatingTexts.forEach((ft) => {';
  const start=s.indexOf(marker, renderStart);
  if(start<0){ console.error('render floatingTexts.forEach marker not found.'); process.exit(3); }
  const openBrace=s.indexOf('{', start);
  let depth=0,end=-1,inStr=null,esc=false,inLine=false,inBlock=false;
  for(let i=openBrace;i<s.length;i++){
    const ch=s[i],nx=s[i+1];
    if(inLine){ if(ch==='\n') inLine=false; continue; }
    if(inBlock){ if(ch==='*'&&nx==='/'){ inBlock=false; i++; } continue; }
    if(inStr){ if(esc){esc=false;continue;} if(ch==='\\'){esc=true;continue;} if(ch===inStr){inStr=null;continue;} continue; }
    if(ch==='/'&&nx==='/'){inLine=true;i++;continue;}
    if(ch==='/'&&nx==='*'){inBlock=true;i++;continue;}
    if(ch==='"'||ch==="'"||ch==='`'){inStr=ch;continue;}
    if(ch==='{') depth++;
    if(ch==='}'){
      depth--;
      if(depth===0){
        const tail=s.slice(i,i+30);
        const m=tail.match(/^}\s*\);/);
        end=i+(m?m[0].length:1);
        break;
      }
    }
  }
  if(end<0){ console.error('Could not find end of render floatingTexts.forEach.'); process.exit(4); }
  const renderBlock=`

  // FIX40_REAL_MOYA_IN_RENDER_AFTER_FLOATING_TEXTS
  if (s.spawnWarnings && s.spawnWarnings.length) {
    const nowFix40 = Date.now();
    s.spawnWarnings = s.spawnWarnings.filter((w) => w && w.until > nowFix40 && typeof w.x === "number" && typeof w.y === "number");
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
  s=s.slice(0,end)+renderBlock+s.slice(end);
  appChanged=true;
  console.log('Inserted real moya render inside render(ctx), after floating texts.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(appChanged?'App.jsx patched.':'App.jsx: no changes or already applied.');

// ================= server.cjs =================
if(!fs.existsSync(serverPath)){ console.log('server.cjs not found; skipped server cleanup.'); console.log('Done.'); process.exit(0); }
backup(serverPath,'fix40');
let sv=fs.readFileSync(serverPath,'utf8');
let serverChanged=false;

// 4) Ensure spawnWarnings store exists.
if(!sv.includes('const spawnWarnings=[];')){
  const anchor="const dungeonChests=spawnChests('dc_',8,DUNGEON.map,'dungeon');";
  if(sv.includes(anchor)){ sv=sv.replace(anchor,anchor+'\nconst spawnWarnings=[];'); serverChanged=true; console.log('Added server spawnWarnings store.'); }
}

// 5) Ensure world() includes spawnWarnings.
if(!sv.includes('spawnWarnings:spawnWarnings.filter')){
  const re=/function world\(\)\{return\{fieldMonsters,dungeonMap:DUNGEON\.map,dungeonEntry:\{x:DUNGEON\.entry\.cx,y:DUNGEON\.entry\.cy\},dungeonExit:\{x:DUNGEON\.exit\.cx,y:DUNGEON\.exit\.cy\},dungeonMonsters,fieldChests,dungeonChests\}\}/;
  if(re.test(sv)){
    sv=sv.replace(re,"function world(){const now=Date.now();return{fieldMonsters,dungeonMap:DUNGEON.map,dungeonEntry:{x:DUNGEON.entry.cx,y:DUNGEON.entry.cy},dungeonExit:{x:DUNGEON.exit.cx,y:DUNGEON.exit.cy},dungeonMonsters,fieldChests,dungeonChests,spawnWarnings:spawnWarnings.filter(w=>(w.until||0)>now)}}");
    serverChanged=true; console.log('Added spawnWarnings to world().');
  }
}

// 6) Clean old warnings in state tick if no cleaner exists.
if(!sv.includes('FIX40_CLEAN_SPAWN_WARNINGS') && !sv.includes('FIX34_CLEAN_SPAWN_WARNINGS') && !sv.includes('FIX37_CLEAN_SPAWN_WARNINGS') && !sv.includes('FIX38_CLEAN_SPAWN_WARNINGS')){
  const anchor='const now=Date.now();for(const[id,p]of players.entries())';
  if(sv.includes(anchor)){
    sv=sv.replace(anchor,"const now=Date.now(); for(let i=spawnWarnings.length-1;i>=0;i--){ if((spawnWarnings[i].until||0)<=now) spawnWarnings.splice(i,1); } // FIX40_CLEAN_SPAWN_WARNINGS\nfor(const[id,p]of players.entries())");
    serverChanged=true; console.log('Added spawnWarnings cleanup.');
  }
}

// 7) Remove duplicate FIX37 death moya block if both FIX38 and FIX37 exist.
if(sv.includes('FIX38_DUNGEON_DEATH_MOYA_AT_DEATH_POS') && sv.includes('FIX37_DEATH_CREATES_VISIBLE_MOYA')){
  const re=/\n\s*\/\/ FIX27_MONSTER_CHEST_DROP\s*\n\s*if\(m\.mode==='dungeon'\) \{\s*\n\s*\/\/ FIX37_DEATH_CREATES_VISIBLE_MOYA[\s\S]*?broadcast\(sw,null\);\s*\n\s*\}/;
  if(re.test(sv)){ sv=sv.replace(re,'\n        // FIX27_MONSTER_CHEST_DROP'); serverChanged=true; console.log('Removed duplicate FIX37 death moya block.'); }
  else console.log('Duplicate FIX37 block marker found but regex did not remove it.');
}

fs.writeFileSync(serverPath,sv,'utf8');
console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');
console.log('Done.');
