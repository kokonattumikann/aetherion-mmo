// fix43_remote_projectile_render_cleanup.cjs
// Fixes remote magic/projectile visuals:
// - Removes older FIX32 remote projectile receive/update that only created scattered trail particles.
// - Removes duplicate sendSkillProjectileFix32 calls after FIX42 sends.
// - Adds actual remote projectile rendering before monsters, matching local bullet style.
// Does not touch moya/spawnWarning.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) { console.error('App.jsx not found:', appPath); process.exit(1); }
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${appPath}.bak_fix43_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);
let changed=false;

function removeBlockByMarker(src, marker, endMarkers){
  let did=false;
  while(src.includes(marker)){
    const mi=src.indexOf(marker);
    let start=src.lastIndexOf('\n', mi); if(start<0) start=0;
    const ends=[];
    for(const em of endMarkers){ const x=src.indexOf(em, mi+marker.length); if(x>mi) ends.push(x); }
    let end=ends.length?Math.min(...ends):-1;
    if(end<0){
      const blank=src.indexOf('\n\n', mi+marker.length);
      end=(blank>mi && blank<mi+2500)?blank:Math.min(src.length, mi+2500);
    }
    src=src.slice(0,start)+'\n'+src.slice(end);
    did=true;
  }
  return {src,did};
}

// 1) Remove old duplicate receive block from FIX32. FIX42 receive remains.
let r=removeBlockByMarker(s,'FIX32_SKILL_PROJECTILE_RECEIVE',["\n      // FIX42_SKILL_PROJECTILE_RECEIVE","\n      if (msg.type === \"chat\"",'\n      // FIX30_FX_RECEIVE']);
if(r.did){ s=r.src; changed=true; console.log('Removed old FIX32 skillProjectile receive block.'); }

// 2) Remove old FIX32 remote projectile update that spawned particles along the path.
r=removeBlockByMarker(s,'FIX32_REMOTE_PROJECTILE_UPDATE',["\n    // FIX42_REMOTE_PROJECTILE_UPDATE",'\n    s.particles = s.particles.filter']);
if(r.did){ s=r.src; changed=true; console.log('Removed old FIX32 remote projectile update/trail block.'); }

// 3) Remove duplicate FIX32 launch send calls. Keep FIX42 sends.
const beforeLen=s.length;
s=s.replace(/\n\s*sendSkillProjectileFix32\(s\.projectiles\[s\.projectiles\.length - 1\]\);\s*\/\/ FIX32_SEND_PROJECTILE_LAUNCH/g,'');
if(s.length!==beforeLen){ changed=true; console.log('Removed duplicate sendSkillProjectileFix32 launch calls.'); }

// 4) Add real remote projectile render before monsters if missing.
if(!s.includes('FIX43_REMOTE_PROJECTILE_RENDER')){
  const anchor='  // monsters\n  s.monsters.forEach((m) => {';
  const render=`  // FIX43_REMOTE_PROJECTILE_RENDER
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
  if(s.includes(anchor)){
    s=s.replace(anchor,render+anchor);
    changed=true;
    console.log('Inserted real remote projectile render before monsters.');
  } else {
    console.log('Could not find monsters render anchor. Search for: // monsters');
  }
}

// 5) Make existing FIX42 update safe and make bullet last enough. If block missing, add it before particles update.
if(!s.includes('FIX42_REMOTE_PROJECTILE_UPDATE')){
  const anchor='s.particles = s.particles.filter((pt) => pt.life > 0);';
  const upd=`// FIX42_REMOTE_PROJECTILE_UPDATE
    s.remoteProjectiles = (s.remoteProjectiles || []).filter((rp) => rp.life > 0);
    s.remoteProjectiles.forEach((rp) => {
      rp.life--;
      rp.x += rp.vx;
      rp.y += rp.vy;
      rp.alpha = rp.life / (rp.maxLife || 1);
    });
    `;
  if(s.includes(anchor)){ s=s.replace(anchor,upd+anchor); changed=true; console.log('Inserted FIX42 remote projectile update.'); }
}

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'fix43 applied.':'No changes made or already applied.');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
