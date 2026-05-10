// fix47_projectiles_pass_water.cjs
// Fix: projectiles should pass over river/water again, but still collide with walls/mountains/etc.
// Applies to both local projectiles and remote projectiles.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) { console.error('App.jsx not found:', appPath); process.exit(1); }
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${appPath}.bak_fix47_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);
let changed=false;

// 1) Add projectile passability helper.
if(!s.includes('function isProjectilePassableFix47(')){
  const helper=`
function isProjectilePassableFix47(t) {
  // Player movement cannot pass water, but projectiles should fly over river/water.
  const waterByNumber = t === 1;
  const waterByEnum = (typeof TILE_TYPES !== "undefined" && TILE_TYPES && t === TILE_TYPES.WATER);
  return isPassableTile(t) || waterByNumber || waterByEnum;
}
`;
  const anchor='function isPassableTile(t)';
  const idx=s.indexOf(anchor);
  if(idx>=0){
    // insert after the isPassableTile function block by finding next function or update anchor
    const next=s.indexOf('\nfunction ', idx+anchor.length);
    if(next>idx){ s=s.slice(0,next)+helper+s.slice(next); }
    else { s=s.slice(0,idx)+helper+s.slice(idx); }
    changed=true;
    console.log('Inserted isProjectilePassableFix47 helper.');
  }else{
    const fallback='function tileAt(';
    const fi=s.indexOf(fallback);
    if(fi>=0){ s=s.slice(0,fi)+helper+s.slice(fi); changed=true; console.log('Inserted isProjectilePassableFix47 helper before tileAt fallback.'); }
    else console.log('Could not find insertion point for projectile passability helper.');
  }
}

// 2) Local projectile wall/water check: use projectile passability instead of movement passability.
const localOld='if (!t.valid || !isPassableTile(t.t)) { pr.life = 0; spawnParticles(s, pr.x, pr.y, pr.color, 10); sendParticleFxFix46(pr.x, pr.y, pr.color, 10, "projectileWallImpact"); /* FIX46_PROJECTILE_WALL_IMPACT_SEND */ return; }';
const localNew='if (!t.valid || !isProjectilePassableFix47(t.t)) { pr.life = 0; spawnParticles(s, pr.x, pr.y, pr.color, 10); sendParticleFxFix46(pr.x, pr.y, pr.color, 10, "projectileWallImpact"); /* FIX47_PROJECTILES_PASS_WATER_LOCAL */ return; }';
if(s.includes(localOld)){
  s=s.replace(localOld,localNew);
  changed=true;
  console.log('Patched local projectile collision to pass water.');
}else{
  // fallback: replace simpler older local check if present
  const re=/if \(!t\.valid \|\| !isPassableTile\(t\.t\)\) \{ pr\.life = 0; spawnParticles\(s, pr\.x, pr\.y, pr\.color, 10\); return; \}/g;
  if(re.test(s)){
    s=s.replace(re,'if (!t.valid || !isProjectilePassableFix47(t.t)) { pr.life = 0; spawnParticles(s, pr.x, pr.y, pr.color, 10); return; } // FIX47_PROJECTILES_PASS_WATER_LOCAL');
    changed=true;
    console.log('Patched local projectile collision fallback to pass water.');
  } else console.log('Local projectile collision anchor not found or already patched.');
}

// 3) Remote projectile wall/water check: also pass water.
const remoteOld='if (!rtFix46.valid || !isPassableTile(rtFix46.t)) {';
const remoteNew='if (!rtFix46.valid || !isProjectilePassableFix47(rtFix46.t)) { // FIX47_PROJECTILES_PASS_WATER_REMOTE';
if(s.includes(remoteOld)){
  s=s.replace(remoteOld,remoteNew);
  changed=true;
  console.log('Patched remote projectile collision to pass water.');
}else{
  const remoteOld2='if (!rtFix46.valid || !isProjectilePassableFix47(rtFix46.t)) {';
  if(s.includes(remoteOld2)) console.log('Remote projectile collision already uses projectile passability.');
  else console.log('Remote projectile collision anchor not found.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'fix47 applied.':'No changes made or already applied.');
console.log('Saved App.jsx:',appPath);
console.log('Done.');
