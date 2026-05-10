// fix10_enemy_chest_sync.cjs
// Adds enemy/chest sync on top of online sync v2/v3.
// Run: node fix10_enemy_chest_sync.cjs
const fs=require('fs');
const appPath='C:/Users/kakik/aetherion-mmo/src/App.jsx';
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:',appPath); process.exit(1); }
let s=fs.readFileSync(appPath,'utf8');
const stamp=new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup=`${appPath}.bak_fix10_${stamp}`;
fs.writeFileSync(backup,s,'utf8');
console.log('Backup App.jsx:',backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break;}return o;}
s=decode(s);

if(!s.includes('ONLINE_MONSTER_CHEST_SYNC_HELPERS')){
  const helpers=`
function syncMonsterState(m) {
  if (!m || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  wsRef.current.send(JSON.stringify({
    type: "monsterState",
    monster: { id: m.id, hp: m.hp, alive: !!m.alive, x: m.x, y: m.y }
  }));
}

function syncChestOpen(ch) {
  if (!ch || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  wsRef.current.send(JSON.stringify({ type: "chestOpen", chestId: ch.id }));
}

// ONLINE_MONSTER_CHEST_SYNC_HELPERS
`;
  const anchor='function applyAOE(';
  const idx=s.indexOf(anchor);
  if(idx>=0){ s=s.slice(0,idx)+helpers+s.slice(idx); console.log('Inserted monster/chest sync helpers.'); }
  else console.log('Could not find applyAOE anchor for sync helpers.');
}else console.log('Sync helpers already exist.');

// Receive monster/chest states inside WebSocket onmessage.
if(!s.includes('ONLINE_MONSTER_CHEST_RECEIVE_V1')){
  const receive=`
      // ONLINE_MONSTER_CHEST_RECEIVE_V1
      if (msg.type === "monsterState" && msg.monster && st) {
        const mm = st.monsters?.find((x) => String(x.id) === String(msg.monster.id));
        if (mm) {
          mm.hp = msg.monster.hp;
          mm.alive = msg.monster.alive;
          if (typeof msg.monster.x === "number") mm.x = msg.monster.x;
          if (typeof msg.monster.y === "number") mm.y = msg.monster.y;
          mm.hurt = 8;
        }
      }
      if (msg.type === "chestOpen" && msg.chestId && st?.chests) {
        const cc = st.chests.find((x) => String(x.id) === String(msg.chestId));
        if (cc) cc.opened = true;
      }
      if (msg.type === "welcome" && st) {
        if (Array.isArray(msg.monsters)) msg.monsters.forEach((ms) => {
          const mm = st.monsters?.find((x) => String(x.id) === String(ms.id));
          if (mm) { mm.hp = ms.hp; mm.alive = ms.alive; }
        });
        if (Array.isArray(msg.chests) && st.chests) msg.chests.forEach((cs) => {
          const cc = st.chests.find((x) => String(x.id) === String(cs.id));
          if (cc) cc.opened = !!cs.opened;
        });
      }
      if (msg.type === "state" && st) {
        if (Array.isArray(msg.monsters)) msg.monsters.forEach((ms) => {
          const mm = st.monsters?.find((x) => String(x.id) === String(ms.id));
          if (mm) { mm.hp = ms.hp; mm.alive = ms.alive; }
        });
        if (Array.isArray(msg.chests) && st.chests) msg.chests.forEach((cs) => {
          const cc = st.chests.find((x) => String(x.id) === String(cs.id));
          if (cc) cc.opened = !!cs.opened;
        });
      }
`;
  // Insert before chat handler in online effect.
  let idx=s.indexOf('      if (msg.type === "chat" && st) {');
  if(idx>=0){ s=s.slice(0,idx)+receive+s.slice(idx); console.log('Inserted monster/chest receive handlers.'); }
  else console.log('Could not find chat handler anchor in WebSocket effect.');
}else console.log('Receive handlers already exist.');

// Send monster state after damage checks by adding sync before kill checks.
if(!s.includes('ONLINE_MONSTER_SYNC_AFTER_HIT_V1')){
  s=s.replace(/if \(m\.hp <= 0\) killMonster\(m\);/g, 'syncMonsterState(m);\n          // ONLINE_MONSTER_SYNC_AFTER_HIT_V1\n          if (m.hp <= 0) killMonster(m);');
  s=s.replace(/if \(m\.hp <= 0\) killMonster\(m\);/g, 'syncMonsterState(m);\n      // ONLINE_MONSTER_SYNC_AFTER_HIT_V1\n      if (m.hp <= 0) killMonster(m);');
  console.log('Patched monster hit sync points.');
}else console.log('Monster hit sync points already patched.');

// In killMonster, sync after alive=false.
if(!s.includes('ONLINE_MONSTER_SYNC_ON_KILL_V1')){
  s=s.replace('m.alive = false;\n    const expGain', 'm.alive = false;\n    syncMonsterState(m);\n    // ONLINE_MONSTER_SYNC_ON_KILL_V1\n    const expGain');
  console.log('Patched killMonster sync.');
}

// Sync chest open if updateChests exists.
if(s.includes('function updateChests(') && !s.includes('ONLINE_CHEST_SYNC_ON_OPEN_V1')){
  s=s.replace('ch.opened = true;\n      if (ch.reward.kind === "gold")', 'ch.opened = true;\n      syncChestOpen(ch);\n      // ONLINE_CHEST_SYNC_ON_OPEN_V1\n      if (ch.reward.kind === "gold")');
  console.log('Patched chest open sync.');
}else if(!s.includes('function updateChests(')) console.log('updateChests not found. Chest sync skipped.');

fs.writeFileSync(appPath,s,'utf8');
console.log('Saved App.jsx:',appPath);
console.log('Done.');
