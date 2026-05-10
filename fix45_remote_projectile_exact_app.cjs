// fix45_remote_projectile_exact_app.cjs
// Exact fix for current App.jsx structure.
// - Removes old FIX32 remote projectile receive/update and duplicate sendSkillProjectileFix32 calls.
// - Inserts remote projectile render using a flexible anchor around "// monsters" / "s.monsters.forEach".
// - Does NOT touch moya/spawnWarning.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) { console.error('App.jsx not found:', appPath); process.exit(1); }
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${appPath}.bak_fix45_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);
let changed=false;

function removeBetween(src, startMarker, endMarker, label){
  const start = src.indexOf(startMarker);
  if(start < 0) return {src, did:false};
  let lineStart = src.lastIndexOf('\n', start);
  if(lineStart < 0) lineStart = 0;
  const end = src.indexOf(endMarker, start + startMarker.length);
  if(end < 0){ console.log(label + ': end marker not found'); return {src, did:false}; }
  console.log('Removed:', label);
  return {src: src.slice(0,lineStart)+'\n'+src.slice(end), did:true};
}

// 1) Remove the old FIX32 skillProjectile receive block, leaving FIX42 receive.
let r=removeBetween(s,'// FIX32_SKILL_PROJECTILE_RECEIVE','// FIX42_SKILL_PROJECTILE_RECEIVE','old FIX32 receive');
s=r.src; changed = changed || r.did;

// 2) Remove old FIX32 remote projectile update, leaving FIX42 update.
r=removeBetween(s,'// FIX32_REMOTE_PROJECTILE_UPDATE','// FIX42_REMOTE_PROJECTILE_UPDATE','old FIX32 update/trail');
s=r.src; changed = changed || r.did;

// 3) Remove duplicate FIX32 send calls and helper. FIX42 helper stays.
const beforeLen=s.length;
s=s.replace(/\n\s*sendSkillProjectileFix32\(s\.projectiles\[s\.projectiles\.length - 1\]\);\s*\/\/ FIX32_SEND_PROJECTILE_LAUNCH/g,'');
s=s.replace(/\nfunction sendSkillProjectileFix32\(pr\) \{[\s\S]*?\n\}/, (m)=>{ console.log('Removed sendSkillProjectileFix32 helper.'); return '\n'; });
if(s.length!==beforeLen){ changed=true; console.log('Removed duplicate FIX32 projectile sends/helper.'); }

// 4) Insert actual remote projectile render before monsters using flexible anchor.
if(!s.includes('FIX45_REMOTE_PROJECTILE_RENDER')){
  const idx=s.indexOf('s.monsters.forEach((m) => {', s.indexOf('function render(ctx)'));
  if(idx < 0){
    console.log('Could not find s.monsters.forEach anchor.');
  } else {
    let insertAt=s.lastIndexOf('\n', idx);
    // If previous line is "// monsters", insert before it.
    const prevLineStart=s.lastIndexOf('\n', insertAt-1);
    const prevLine=s.slice(prevLineStart+1, insertAt).trim();
    if(prevLine === '// monsters') insertAt=prevLineStart;
    const render=`
  // FIX45_REMOTE_PROJECTILE_RENDER
  (s.remoteProjectiles || []).forEach((rp) => {
    const x = rp.x - cam.x;
    const y = rp.y - cam.y;
    if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0.25, rp.alpha || 1);
    ctx.fillStyle = rp.color || "#fbbf24";
    ctx.beginPath();
    ctx.arc(x, y, rp.size || 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

`;
    s=s.slice(0,insertAt)+render+s.slice(insertAt);
    changed=true;
    console.log('Inserted remote projectile render before monster render.');
  }
}

// 5) Ensure FIX42 update exists and does not create trail particles.
if(!s.includes('FIX42_REMOTE_PROJECTILE_UPDATE')){
  const anchor='s.particles = s.particles.filter((pt) => pt.life > 0);';
  const update=`// FIX42_REMOTE_PROJECTILE_UPDATE
    s.remoteProjectiles = (s.remoteProjectiles || []).filter((rp) => rp.life > 0);
    s.remoteProjectiles.forEach((rp) => {
      rp.life--;
      rp.x += rp.vx;
      rp.y += rp.vy;
      rp.alpha = rp.life / (rp.maxLife || 1);
    });
    `;
  if(s.includes(anchor)){ s=s.replace(anchor, update+anchor); changed=true; console.log('Inserted remote projectile update.'); }
}

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'fix45 applied.':'No changes made or already applied.');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
