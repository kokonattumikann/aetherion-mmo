// fix27_mobile_ui_respawn_chestdrops.cjs
// Mobile UI: move compact HP/MP/EXP HUD upward and keep chat button below it.
// Server: dungeon monsters respawn after a while; killed monsters can drop a chest.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}

// ===== App.jsx mobile UI polish =====
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:', appPath); process.exit(1); }
backup(appPath,'fix27');
let s=decode(fs.readFileSync(appPath,'utf8'));
let appChanged=false;

// Move compact HUD upward. Existing fix26 used bottom 174/176-ish.
const replacements = [
  ['bottom: 174,\n      zIndex: 10000,', 'bottom: 252,\n      zIndex: 10000,'],
  ['bottom: ui.inShop ? 172 : 176,', 'bottom: ui.inShop ? 318 : 302,'],
  ['padding: "7px 9px",\n      borderRadius: 14,', 'padding: "6px 9px",\n      borderRadius: 14,'],
  ['gridTemplateColumns: "34px 1fr 44px",', 'gridTemplateColumns: "32px 1fr 42px",'],
  ['height: 8, borderRadius: 999,', 'height: 7, borderRadius: 999,'],
  ['minWidth: 36, height: 36,', 'minWidth: 34, height: 34,'],
  ['marginTop: 5, pointerEvents: "auto"', 'marginTop: 4, pointerEvents: "auto"'],
];
for(const [a,b] of replacements){ if(s.includes(a)){ s=s.replaceAll(a,b); appChanged=true; } }

// Make the chat button a little smaller so it does not cover items.
if(s.includes('width: 46,\n        height: 38,')){
  s=s.replaceAll('width: 46,\n        height: 38,','width: 42,\n        height: 34,');
  appChanged=true;
}

fs.writeFileSync(appPath,s,'utf8');
console.log(appChanged ? 'App.jsx mobile UI adjusted.' : 'App.jsx: no mobile UI anchors changed.');

// ===== server.cjs respawn + chest drops =====
if(!fs.existsSync(serverPath)){ console.log('server.cjs not found; server respawn/drop patch skipped.'); console.log('Done.'); process.exit(0); }
backup(serverPath,'fix27');
let sv=fs.readFileSync(serverPath,'utf8');
let serverChanged=false;

// 1) Dungeon dead monsters respawn after 35 seconds. Patch every monster loop's dead check.
if(!sv.includes('FIX27_DUNGEON_RESPAWN')){
  const deadCheck='if(!m.alive)continue;';
  if(sv.includes(deadCheck)){
    sv=sv.replaceAll(deadCheck, `if(!m.alive){
      // FIX27_DUNGEON_RESPAWN
      if(m.mode==='dungeon' && m.respawnAt && Date.now()>=m.respawnAt){
        const rp=randomPass(map,mode);
        m.x=rp.x; m.y=rp.y; m.tx=rp.x; m.ty=rp.y;
        m.hp=m.maxHp; m.alive=true; m.respawnAt=0; m.nextWander=Date.now()+ri(1000,3000);
      } else continue;
    }`);
    console.log('Patched dungeon monster respawn.');
    serverChanged=true;
  } else console.log('Dead monster check anchor not found for respawn.');
} else console.log('Dungeon respawn already patched.');

// 2) On monster death, schedule dungeon respawn and sometimes drop a chest.
if(!sv.includes('FIX27_MONSTER_CHEST_DROP')){
  const killPattern="if(m.hp<=0){m.alive=false;send(ws,{type:'reward',exp:m.exp,gold:m.gold})}";
  const killPatch=`if(m.hp<=0){
        m.alive=false;
        // FIX27_MONSTER_CHEST_DROP
        if(m.mode==='dungeon') m.respawnAt=Date.now()+35000;
        send(ws,{type:'reward',exp:m.exp,gold:m.gold});
        if(rnd()<0.18){
          const chestArr=String(m.id).startsWith('dm_')?dungeonChests:fieldChests;
          const prefix=String(m.id).startsWith('dm_')?'dc_drop_':'fc_drop_';
          const chest={id:prefix+Date.now()+'_'+Math.floor(rnd()*99999),mode:m.mode||'field',x:m.x,y:m.y,opened:false,reward:reward()};
          chestArr.push(chest);
          broadcast({type:'chestDrop',chest},null);
        }
      }`;
  if(sv.includes(killPattern)){
    sv=sv.replace(killPattern,killPatch);
    console.log('Patched monster death chest drops.');
    serverChanged=true;
  } else {
    const killRegex=/if\(m\.hp<=0\)\{m\.alive=false;send\(ws,\{type:'reward',exp:m\.exp,gold:m\.gold\}\)\}/;
    if(killRegex.test(sv)){
      sv=sv.replace(killRegex,killPatch);
      console.log('Patched monster death chest drops by regex.');
      serverChanged=true;
    } else console.log('Monster kill reward anchor not found for chest drops.');
  }
} else console.log('Monster chest drop already patched.');

// 3) Client can receive chestDrop immediately; otherwise state tick also includes it.
// This patch is on server only for broadcast; App receive handler usually ignores chestDrop, but state sync handles it within 250ms.

fs.writeFileSync(serverPath,sv,'utf8');
console.log(serverChanged ? 'server.cjs respawn/drop adjusted.' : 'server.cjs: no respawn/drop changes made.');
console.log('Done.');
