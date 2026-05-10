// fix21_direction_mode_filter.cjs
// Fixes:
// - Remote UP direction: server now preserves dir=0; client also normalizes dir.
// - Hide remote players who are in a different mode (field vs dungeon).
// - Remove optional direction arrows from fix20.
const fs=require('fs');
const appPath='C:/Users/kakik/aetherion-mmo/src/App.jsx';
if(!fs.existsSync(appPath)){console.error('App.jsx not found:',appPath);process.exit(1)}
let s=fs.readFileSync(appPath,'utf8');
const stamp=new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup=`${appPath}.bak_fix21_${stamp}`;
fs.writeFileSync(backup,s,'utf8');
console.log('Backup App.jsx:',backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);
let changed=false;

// 1) Ensure outgoing updates include current mode in all common payload forms.
s=s.replace(/animFrame: p\.animFrame(\s*)\}/g,'animFrame: p.animFrame, mode: s.mode$1}');
s=s.replace(/animFrame: p\.animFrame(\s*)\}/g,'animFrame: p.animFrame, mode: st.mode$1}');

// 2) Normalize incoming remote player direction; do not let 0 become DOWN.
if(!s.includes('function normalizeRemotePlayerFix21(')){
const helper=`
function normalizeRemotePlayerFix21(pl) {
  if (!pl) return pl;
  const d = Number(pl.dir);
  return { ...pl, dir: Number.isFinite(d) ? d : DIR.DOWN, mode: pl.mode || "field" };
}
`;
const idx=s.indexOf('function monsterFromServer(');
if(idx>=0){s=s.slice(0,idx)+helper+'\n'+s.slice(idx);console.log('Inserted remote player normalizer.');changed=true;}
else console.log('monsterFromServer anchor not found for normalizer.');
}

// Patch welcome player list normalization.
s=s.replace(/next\[pl\.id\] = pl;/g,'next[pl.id] = normalizeRemotePlayerFix21(pl);');
s=s.replace(/\[msg\.player\.id\]: msg\.player/g,'[msg.player.id]: normalizeRemotePlayerFix21(msg.player)');

// 3) Hide remote players in another mode.
if(!s.includes('FIX21_REMOTE_MODE_FILTER')){
const anchor='Object.values(remotePlayersRef.current || {}).forEach((op) => {';
if(s.includes(anchor)){
  s=s.replace(anchor,anchor+'\n    // FIX21_REMOTE_MODE_FILTER\n    if ((op.mode || "field") !== (s.mode || "field")) return;');
  console.log('Inserted remote mode filter.');changed=true;
}else console.log('remote players render loop anchor not found.');
}

// 4) Remove direction arrow call added by fix20; arrows are no longer desired.
const arrowBlock=/\n\s*\/\/\s*FIX20_REMOTE_FACING_ARROW\s*\n\s*drawFacingArrowFix20\([^\n]*\);/g;
if(arrowBlock.test(s)){s=s.replace(arrowBlock,'');console.log('Removed remote direction arrows.');changed=true;}
else console.log('Remote direction arrows not found or already removed.');

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'fix21 applied.':'No structural changes made, but text replacements may still have run.');
console.log('Saved App.jsx:',appPath);
console.log('Done.');
