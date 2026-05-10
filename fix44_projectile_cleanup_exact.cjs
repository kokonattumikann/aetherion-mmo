// fix44_projectile_cleanup_exact.cjs
// Based on the current App.jsx structure:
// - Remove old FIX32 skillProjectile receive block.
// - Remove old FIX32 remote projectile update block that spawns trail particles.
// - Remove duplicate sendSkillProjectileFix32(...) calls.
// - Insert actual remote projectile bullet rendering before monsters.
// This does not touch moya/spawnWarning.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) { console.error('App.jsx not found:', appPath); process.exit(1); }
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${appPath}.bak_fix44_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s = decode(s);
let changed=false;

function removeBetween(src, startMarker, endMarker, label){
  const start = src.indexOf(startMarker);
  if (start < 0) return {src, did:false};
  let lineStart = src.lastIndexOf('\n', start);
  if (lineStart < 0) lineStart = 0;
  const end = src.indexOf(endMarker, start + startMarker.length);
  if (end < 0) {
    console.log(label + ': end marker not found:', endMarker);
    return {src, did:false};
  }
  const out = src.slice(0, lineStart) + '\n' + src.slice(end);
  console.log('Removed block:', label);
  return {src: out, did:true};
}

// 1) Remove old FIX32 receive block; FIX42 receive remains.
let r = removeBetween(s, '// FIX32_SKILL_PROJECTILE_RECEIVE', '// FIX42_SKILL_PROJECTILE_RECEIVE', 'old FIX32 skillProjectile receive');
s = r.src; changed = changed || r.did;

// 2) Remove old FIX32 update block; FIX42 update remains.
r = removeBetween(s, '// FIX32_REMOTE_PROJECTILE_UPDATE', '// FIX42_REMOTE_PROJECTILE_UPDATE', 'old FIX32 remote projectile update/trail');
s = r.src; changed = changed || r.did;

// 3) Remove duplicate FIX32 projectile sends.
const beforeSend = s.length;
s = s.replace(/\n\s*sendSkillProjectileFix32\(s\.projectiles\[s\.projectiles\.length - 1\]\);\s*\/\/ FIX32_SEND_PROJECTILE_LAUNCH/g, '');
if (s.length !== beforeSend) { changed=true; console.log('Removed duplicate sendSkillProjectileFix32 calls.'); }

// 4) Insert actual remote projectile render before monsters.
if (!s.includes('FIX44_REMOTE_PROJECTILE_RENDER')) {
  const anchor = '  // monsters\n  s.monsters.forEach((m) => {';
  const render = `  // FIX44_REMOTE_PROJECTILE_RENDER
  (s.remoteProjectiles || []).forEach((rp) => {
    const x = rp.x - cam.x;
    const y = rp.y - cam.y;
    if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
    ctx.globalAlpha = Math.max(0.25, rp.alpha || 1);
    ctx.fillStyle = rp.color || "#fbbf24";
    ctx.beginPath();
    ctx.arc(x, y, rp.size || 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });

`;
  if (s.includes(anchor)) {
    s = s.replace(anchor, render + anchor);
    changed = true;
    console.log('Inserted actual remote projectile bullet render before monsters.');
  } else {
    console.log('Could not find monster render anchor. Search for "// monsters" in render().');
  }
}

// 5) If FIX42 update is absent, add it before particle update.
if (!s.includes('FIX42_REMOTE_PROJECTILE_UPDATE')) {
  const anchor = 's.particles = s.particles.filter((pt) => pt.life > 0);';
  const update = `// FIX42_REMOTE_PROJECTILE_UPDATE
    s.remoteProjectiles = (s.remoteProjectiles || []).filter((rp) => rp.life > 0);
    s.remoteProjectiles.forEach((rp) => {
      rp.life--;
      rp.x += rp.vx;
      rp.y += rp.vy;
      rp.alpha = rp.life / (rp.maxLife || 1);
    });
    `;
  if (s.includes(anchor)) {
    s = s.replace(anchor, update + anchor);
    changed = true;
    console.log('Inserted FIX42 remote projectile update.');
  }
}

fs.writeFileSync(appPath, s, 'utf8');
console.log(changed ? 'fix44 applied.' : 'No changes made or already applied.');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
