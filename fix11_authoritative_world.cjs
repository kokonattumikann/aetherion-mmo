// fix11_authoritative_world.cjs
const fs=require('fs');
const appPath='C:/Users/kakik/aetherion-mmo/src/App.jsx';
if(!fs.existsSync(appPath)){console.error('App.jsx not found:',appPath);process.exit(1);}
let s=fs.readFileSync(appPath,'utf8');
const stamp=new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup=`${appPath}.bak_fix11_${stamp}`; fs.writeFileSync(backup,s,'utf8'); console.log('Backup App.jsx:',backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break;}return o;}
s=decode(s);
if(!s.includes('SERVER_AUTHORITATIVE_WORLD_HELPERS')){
const helpers=`
function monsterFromServer(sm) {
  const type = MONSTER_TYPES[sm.typeIndex ?? 0] || MONSTER_TYPES[0];
  return { id: sm.id, ...type, level: sm.level || 1, maxHp: sm.maxHp || type.hp, hp: sm.hp ?? sm.maxHp ?? type.hp, x: sm.x || TILE, y: sm.y || TILE, tx: sm.x || TILE, ty: sm.y || TILE, alive: !!sm.alive, hurt: 0, slow: 0, dot: 0, moveTimer: 999999, serverOwned: true, _lastHp: sm.hp ?? sm.maxHp ?? type.hp };
}
function applyServerWorld(msg) {
  const st = stateRef.current; if (!st) return;
  if (Array.isArray(msg.monsters)) st.monsters = msg.monsters.map((sm) => monsterFromServer(sm));
  if (Array.isArray(msg.chests)) st.chests = msg.chests.map((ch) => ({ id: ch.id, x: ch.x, y: ch.y, opened: !!ch.opened, reward: ch.reward }));
}
function sendHitMonster(m, dmg) { if (!m || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return; wsRef.current.send(JSON.stringify({ type: "hitMonster", id: m.id, dmg: Math.max(1, Math.round(dmg || 1)) })); }
function syncMonsterState(m) { const before = m?._lastHp ?? m?.maxHp ?? 1; const dmg = Math.max(1, Math.round(before - (m?.hp ?? before)) || 1); if (m) m._lastHp = m.hp; sendHitMonster(m, dmg); }
function syncChestOpen(ch) { if (!ch || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return; wsRef.current.send(JSON.stringify({ type: "openChest", id: ch.id })); }
// SERVER_AUTHORITATIVE_WORLD_HELPERS
`;
let idx=s.indexOf('function applyAOE('); if(idx>=0){s=s.slice(0,idx)+helpers+s.slice(idx);console.log('Inserted authoritative helpers.');} else console.log('applyAOE anchor not found.');
}
if(!s.includes('SERVER_AUTHORITATIVE_WORLD_RECEIVE')){
const receive=`
      // SERVER_AUTHORITATIVE_WORLD_RECEIVE
      if ((msg.type === "welcome" || msg.type === "state") && st) applyServerWorld(msg);
      if (msg.type === "monsterState" && msg.monster && st) { const mm = st.monsters?.find((x) => String(x.id) === String(msg.monster.id)); if (mm) { mm.hp = msg.monster.hp; mm.alive = msg.monster.alive; mm.x = msg.monster.x; mm.y = msg.monster.y; mm.hurt = 10; mm._lastHp = msg.monster.hp; } }
      if (msg.type === "reward" && st) { const p = st.player; p.exp += msg.exp || 0; p.gold += msg.gold || 0; spawnFloatingText(st, p.x, p.y - 55, "+" + (msg.exp || 0) + "EXP +" + (msg.gold || 0) + "G", "#ffd700"); while (p.exp >= p.expToNext) { p.exp -= p.expToNext; p.level++; p.expToNext = Math.floor(p.expToNext * 1.5); p.maxHp += 12; p.hp = p.maxHp; p.maxMp += 8; p.mp = p.maxMp; p.atk += 3; p.def += 2; } }
      if (msg.type === "chestReward" && st) { if (msg.reward?.kind === "gold") st.player.gold += msg.reward.gold || 0; if (msg.reward?.kind === "item") { const item = ITEM_TYPES[msg.reward.itemIndex || 0]; if (item) addItemToInventory(st, item, msg.reward.qty || 1); } }
      if (msg.type === "chestOpen" && msg.chestId && st?.chests) { const cc = st.chests.find((x) => String(x.id) === String(msg.chestId)); if (cc) cc.opened = true; }
`;
let idx=s.indexOf('      if (msg.type === "chat" && st) {'); if(idx>=0){s=s.slice(0,idx)+receive+s.slice(idx);console.log('Inserted authoritative receive.');} else console.log('chat handler anchor not found.');
}
// Damage sends request and prevents local reward while online.
if(!s.includes('SERVER_AUTHORITATIVE_HIT_SEND_PATCH')){
  s=s.replace(/(m\.hp -= real;\s*\n\s*m\.hurt = \d+;)/g, '$1\n          syncMonsterState(m);\n          // SERVER_AUTHORITATIVE_HIT_SEND_PATCH');
  s=s.replace(/if \(m\.hp <= 0\) killMonster\(m\);/g, 'if (m.hp <= 0) { if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) m.hp = 1; else killMonster(m); }');
  console.log('Patched hit send/local kill guard.');
}
if(s.includes('function updateChests(') && !s.includes('SERVER_AUTHORITATIVE_CHEST_OPEN_PATCH')){
  s=s.replace('ch.opened = true;\n      if (ch.reward.kind === "gold")', 'ch.opened = true;\n      syncChestOpen(ch);\n      // SERVER_AUTHORITATIVE_CHEST_OPEN_PATCH\n      if (ch.reward.kind === "gold")');
  console.log('Patched chest open request.');
}
fs.writeFileSync(appPath,s,'utf8'); console.log('Saved App.jsx:',appPath); console.log('Done.');
