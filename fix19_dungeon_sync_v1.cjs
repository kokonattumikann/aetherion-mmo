// fix19_dungeon_sync_v1.cjs
const fs=require('fs');const appPath='C:/Users/kakik/aetherion-mmo/src/App.jsx';if(!fs.existsSync(appPath)){console.error('App.jsx not found:',appPath);process.exit(1)}let s=fs.readFileSync(appPath,'utf8');const stamp=new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);const backup=`${appPath}.bak_fix19_${stamp}`;fs.writeFileSync(backup,s,'utf8');console.log('Backup App.jsx:',backup);function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}s=decode(s);
// include current mode in hello/update messages
s=s.replace(/animFrame: p\.animFrame \}\)\);/g,'animFrame: p.animFrame, mode: s.mode }) );');
s=s.replace(/animFrame: p\.animFrame \}\)\)/g,'animFrame: p.animFrame, mode: st.mode })');
// replace authoritative helpers
s=s.replace(/\nfunction monsterFromServer\(sm[\s\S]*?\/\/ SERVER_AUTHORITATIVE_WORLD_HELPERS\n/,'\n');
const helpers=`
function monsterFromServer(sm, prev = null) {
  const type = MONSTER_TYPES[sm.typeIndex ?? 0] || MONSTER_TYPES[0];
  const oldHp = prev?._lastHp ?? prev?.hp ?? sm.hp ?? sm.maxHp ?? type.hp;
  const hp = sm.hp ?? sm.maxHp ?? type.hp;
  return { id: sm.id, ...type, level: sm.level || 1, maxHp: sm.maxHp || type.hp, hp, x: sm.x || TILE, y: sm.y || TILE, tx: sm.x || TILE, ty: sm.y || TILE, alive: !!sm.alive, hurt: hp < oldHp ? 12 : (prev?.hurt || 0), slow: 0, dot: 0, moveTimer: 999999, serverOwned: true, _lastHp: hp, mode: sm.mode || "field" };
}
function applyServerWorld(msg) {
  const st = stateRef.current; if (!st) return;
  st.serverWorld = { ...(st.serverWorld || {}), ...msg };
  if (st.mode === "field" && Array.isArray(msg.fieldMonsters)) { const prev = new Map((st.monsters||[]).map(m=>[String(m.id),m])); st.field.monsters = msg.fieldMonsters.map(sm=>monsterFromServer(sm, prev.get(String(sm.id)))); st.monsters = st.field.monsters; }
  if (st.mode === "dungeon") { if (Array.isArray(msg.dungeonMap)) { st.map = msg.dungeonMap; if (!st.dungeon) st.dungeon = {}; st.dungeon.map = msg.dungeonMap; } if (Array.isArray(msg.dungeonMonsters)) { const prev = new Map((st.monsters||[]).map(m=>[String(m.id),m])); st.monsters = msg.dungeonMonsters.map(sm=>monsterFromServer(sm, prev.get(String(sm.id)))); if (!st.dungeon) st.dungeon = {}; st.dungeon.monsters = st.monsters; } }
  if (Array.isArray(msg.fieldChests) && st.mode === "field") { st.field.chests = msg.fieldChests.map(ch=>({id:ch.id,x:ch.x,y:ch.y,opened:!!ch.opened,reward:ch.reward})); st.chests = st.field.chests; }
  if (Array.isArray(msg.dungeonChests) && st.mode === "dungeon") { st.chests = msg.dungeonChests.map(ch=>({id:ch.id,x:ch.x,y:ch.y,opened:!!ch.opened,reward:ch.reward})); if (!st.dungeon) st.dungeon = {}; st.dungeon.chests = st.chests; }
}
function sendHitMonster(m, dmg) { if (!m || !m.serverOwned || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return false; wsRef.current.send(JSON.stringify({ type: "hitMonster", id: m.id, dmg: Math.max(1, Math.round(dmg || 1)) })); return true; }
function syncMonsterState(m) { const before = m?._lastHp ?? m?.maxHp ?? 1; const dmg = Math.max(1, Math.round(before - (m?.hp ?? before)) || 1); if (sendHitMonster(m,dmg) && m) m.hp = Math.max(1,before); }
function syncChestOpen(ch) { if (!ch || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return false; wsRef.current.send(JSON.stringify({ type: "openChest", id: ch.id })); return true; }
// SERVER_AUTHORITATIVE_WORLD_HELPERS
`;
let idx=s.indexOf('function applyAOE(');if(idx>=0){s=s.slice(0,idx)+helpers+s.slice(idx);console.log('Inserted dungeon-aware helpers.')}else console.log('applyAOE anchor not found.');
// add receive handlers
if(!s.includes('SERVER_WORLD_RECEIVE_FIX19')){const receive=`
      // SERVER_WORLD_RECEIVE_FIX19
      if ((msg.type === "welcome" || msg.type === "state") && st) applyServerWorld(msg);
      if (msg.type === "monsterState" && msg.monster && st) { const mm = st.monsters?.find(x=>String(x.id)===String(msg.monster.id)); if (mm) { const old=mm.hp; mm.hp=msg.monster.hp; mm.alive=msg.monster.alive; mm.x=msg.monster.x; mm.y=msg.monster.y; mm.tx=msg.monster.x; mm.ty=msg.monster.y; mm.hurt=12; mm._lastHp=msg.monster.hp; const dd=typeof msg.dmg==="number"?msg.dmg:Math.max(0,Math.round(old-mm.hp)); if(dd>0) spawnFloatingText(st,mm.x,mm.y-24,"-"+dd,"#e2e8f0"); } }
      if (msg.type === "playerDamage" && st) { const p=st.player; const dmg=msg.dmg||1; p.hp=Math.max(0,p.hp-dmg); p.invincible=45; spawnFloatingText(st,p.x,p.y-22,"-"+dmg,"#ef4444"); spawnParticles(st,p.x,p.y,"#ef4444",6); if(p.hp<=0&&!p.dead){p.dead=true; setTimeout(()=>setScreen("gameover"),250);} }
      if (msg.type === "reward" && st) { const p=st.player; p.exp += msg.exp||0; p.gold += msg.gold||0; spawnFloatingText(st,p.x,p.y-55,"+"+(msg.exp||0)+"EXP +"+(msg.gold||0)+"G","#ffd700"); while(p.exp>=p.expToNext){p.exp-=p.expToNext;p.level++;p.expToNext=Math.floor(p.expToNext*1.5);p.maxHp+=12;p.hp=p.maxHp;p.maxMp+=8;p.mp=p.maxMp;p.atk+=3;p.def+=2;} }
      if (msg.type === "chestReward" && st) { if(msg.reward?.kind==="gold") st.player.gold += msg.reward.gold||0; if(msg.reward?.kind==="item"){ const item=ITEM_TYPES[msg.reward.itemIndex||0]; if(item){ const ex=st.inventory.find(i=>i.name===item.name); if(ex) ex.qty += msg.reward.qty||1; else st.inventory.push({...item, qty: msg.reward.qty||1}); } } }
      if (msg.type === "chestOpen" && msg.chestId && st?.chests) { const cc=st.chests.find(x=>String(x.id)===String(msg.chestId)); if(cc) cc.opened=true; }
`;idx=s.indexOf('      if (msg.type === "chat" && st) {');if(idx>=0){s=s.slice(0,idx)+receive+s.slice(idx);console.log('Inserted receive fix19.')}else console.log('chat handler anchor not found.')}
fs.writeFileSync(appPath,s,'utf8');console.log('Saved App.jsx:',appPath);console.log('Done.');
