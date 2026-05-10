// fix36_real_moya_final_position.cjs
// Replaces the debug forced moya with the real spawnWarning moya render.
// Draws spawnWarnings after floatingTexts so the effect is never erased by clearRect or covered by map layers.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) {
  console.error('App.jsx not found:', appPath);
  process.exit(1);
}
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${appPath}.bak_fix36_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);
let changed=false;

// 1) Remove debug forced moya block inserted by fix35.
const debugRe=/\n\s*\/\/ ===== FIX35_FORCE_MOYA_DEBUG =====[\s\S]*?\/\/ ===== FIX35_FORCE_MOYA_DEBUG =====\s*/g;
if(debugRe.test(s)){
  s=s.replace(debugRe,'\n');
  console.log('Removed FIX35 debug forced moya block.');
  changed=true;
}else{
  console.log('No FIX35 debug block found.');
}

// 2) Remove older spawn warning render blocks that may be before monster layer.
const oldRenderRe=/\n\s*\/\/ FIX(?:28|32|33|34)_SPAWN_WARNING_RENDER[\s\S]*?(?=\n\s*\/\/ monsters\n\s*s\.monsters\.forEach\(\(m\) => \{)/g;
if(oldRenderRe.test(s)){
  s=s.replace(oldRenderRe,'\n');
  console.log('Removed older spawn warning render block(s).');
  changed=true;
}

// 3) Ensure state snapshot spawnWarnings are applied.
if(!s.includes('FIX36_APPLY_SPAWN_WARNINGS_STATE')){
  const anchor='st.serverWorld = { ...(st.serverWorld || {}), ...msg };';
  const insert=`st.serverWorld = { ...(st.serverWorld || {}), ...msg };
  // FIX36_APPLY_SPAWN_WARNINGS_STATE
  if (Array.isArray(msg.spawnWarnings)) {
    st.spawnWarnings = msg.spawnWarnings
      .filter((w) => (w.mode || st.mode || "dungeon") === (st.mode || "field"))
      .map((w) => ({
        id: w.id,
        x: w.x,
        y: w.y,
        until: Date.now() + (w.ms || Math.max(500, (w.until || Date.now()) - Date.now())),
      }));
  }`;
  if(s.includes(anchor)){
    s=s.replace(anchor,insert);
    console.log('Ensured state snapshot spawnWarning apply.');
    changed=true;
  }else{
    console.log('Could not find applyServerWorld serverWorld anchor; skipped state apply insert.');
  }
}

// 4) Insert final real moya render directly after floatingTexts forEach block.
if(!s.includes('FIX36_REAL_MOYA_AFTER_FLOATING_TEXTS')){
const finalRender=`

  // FIX36_REAL_MOYA_AFTER_FLOATING_TEXTS
  if (s.spawnWarnings) {
    const nowFix36 = Date.now();
    s.spawnWarnings = s.spawnWarnings.filter((w) => w.until > nowFix36);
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
  // exact floating text block end in current App.jsx
  const ftEnd=`ctx.globalAlpha = 1;
  });`;
  const idx=s.indexOf(ftEnd);
  if(idx>=0){
    const insertAt=idx+ftEnd.length;
    s=s.slice(0,insertAt)+finalRender+s.slice(insertAt);
    console.log('Inserted real moya render after floatingTexts block.');
    changed=true;
  }else{
    console.log('Could not find floatingTexts block end. Search for: ctx.globalAlpha = 1; then });');
  }
}

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'fix36 applied.':'No changes made or already applied.');
console.log('Saved App.jsx:',appPath);
console.log('Done.');
