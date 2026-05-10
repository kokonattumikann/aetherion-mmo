// fix13_stable_field_world.cjs
const fs=require('fs');const appPath='C:/Users/kakik/aetherion-mmo/src/App.jsx';if(!fs.existsSync(appPath)){console.error('App.jsx not found:',appPath);process.exit(1)}let s=fs.readFileSync(appPath,'utf8');const stamp=new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);const backup=`${appPath}.bak_fix13_${stamp}`;fs.writeFileSync(backup,s,'utf8');console.log('Backup App.jsx:',backup);function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}s=decode(s);
s=s.replace('otherPlayers: spawnNPCPlayers(),','otherPlayers: [],');
s=s.replace(/\nfunction monsterFromServer\(sm[\s\S]*?\/\/ SERVER_AUTHORITATIVE_WORLD_HELPERS\n/,'\n');
const helpers=`
function monsterFromServer(sm, prev = null) {
  const type = MONSTER_TYPES[sm.typeIndex ?? 0] || MONSTER_TYPES[0];
  const oldHp = prev?._lastHp ?? prev?.hp ?? sm.hp ?? sm.maxHp ?? type.hp;
  const hp = sm.hp ?? sm.maxHp ?? type.hp;
  return { id: sm.id, ...type, level: sm.level || 1, maxHp: sm.maxHp || type.hp, hp, x: typeof sm.x === "number" ? sm.x : (prev?.x || TILE), y: typeof sm.y === "number" ? sm.y : (prev?.y || TILE), tx: typeof sm.x === "number" ? sm.x : (prev?.tx || TILE), ty: typeof sm.y === "number" ? sm.y : (prev?.ty || TILE), alive: !!sm.alive, hurt: hp < oldHp ? 12 : (prev?.hurt || 0), slow: 0, dot: 0, moveTimer: 999999, serverOwned: true, _lastHp: hp, animFrame: prev?.animFrame || 0 };
}
function applyServerWorld(msg) {
  const st = stateRef.current; if (!st) return;
  if (st.mode === "field" && Array.isArray(msg.fieldMonsters)) { const prevMap = new Map((st.monsters || []).map((m)=>[String(m.id),m])); st.field.monsters = msg.fieldMonsters.map((sm)=>monsterFromServer(sm, prevMap.get(String(sm.id)))); st.monsters = st.field.monsters; }
  if (Array.isArray(msg.chests)) { st.field.chests = msg.chests.map((ch)=>({id:ch.id,x:ch.x,y:ch.y,opened:!!ch.opened,reward:ch.reward})); if (st.mode === "field") st.chests = st.field.chests; }
}
function sendHitMonster(m, dmg) { if (!m || !m.serverOwned || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return false; wsRef.current.send(JSON.stringify({ type: "hitMonster", id: m.id, dmg: Math.max(1, Math.round(dmg || 1)) })); return true; }
function syncMonsterState(m) { const before = m?._lastHp ?? m?.maxHp ?? 1; const dmg = Math.max(1, Math.round(before - (m?.hp ?? before)) || 1); if (sendHitMonster(m,dmg) && m) m.hp = Math.max(1,before); }
function syncChestOpen(ch) { if (!ch || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return false; wsRef.current.send(JSON.stringify({ type: "openChest", id: ch.id })); return true; }
// SERVER_AUTHORITATIVE_WORLD_HELPERS
`;
let idx=s.indexOf('function applyAOE(');if(idx>=0){s=s.slice(0,idx)+helpers+s.slice(idx);console.log('Inserted stable helpers.')}else console.log('applyAOE anchor not found.');
if(!s.includes('SERVER_WORLD_RECEIVE_V3')){const receive=`
      // SERVER_WORLD_RECEIVE_V3
      if ((msg.type === "welcome" || msg.type === "state") && st) applyServerWorld(msg);
      if (msg.type === "monsterState" && msg.monster && st && st.mode === "field") { const mm = st.monsters?.find((x)=>String(x.id)===String(msg.monster.id)); if (mm) { const old=mm.hp; mm.hp=msg.monster.hp; mm.alive=msg.monster.alive; mm.x=msg.monster.x; mm.y=msg.monster.y; mm.tx=msg.monster.x; mm.ty=msg.monster.y; mm.hurt=12; mm._lastHp=msg.monster.hp; const dd=typeof msg.dmg==="number"?msg.dmg:Math.max(0,Math.round(old-mm.hp)); if(dd>0) spawnFloatingText(st,mm.x,mm.y-24,"-"+dd,"#e2e8f0"); } }
      if (msg.type === "reward" && st) { const p=st.player; p.exp += msg.exp || 0; p.gold += msg.gold || 0; spawnFloatingText(st,p.x,p.y-55,"+"+(msg.exp||0)+"EXP +"+(msg.gold||0)+"G","#ffd700"); while(p.exp>=p.expToNext){p.exp-=p.expToNext;p.level++;p.expToNext=Math.floor(p.expToNext*1.5);p.maxHp+=12;p.hp=p.maxHp;p.maxMp+=8;p.mp=p.maxMp;p.atk+=3;p.def+=2;} }
      if (msg.type === "chestReward" && st) { if (msg.reward?.kind === "gold") st.player.gold += msg.reward.gold || 0; if (msg.reward?.kind === "item") { const item=ITEM_TYPES[msg.reward.itemIndex||0]; if(item) addItemToInventory(st,item,msg.reward.qty||1); } }
      if (msg.type === "chestOpen" && msg.chestId && st?.field?.chests) { const cc=st.field.chests.find((x)=>String(x.id)===String(msg.chestId)); if(cc) cc.opened=true; if(st.mode==="field"&&st.chests) { const c2=st.chests.find((x)=>String(x.id)===String(msg.chestId)); if(c2)c2.opened=true; } }
`;idx=s.indexOf('      if (msg.type === "chat" && st) {');if(idx>=0){s=s.slice(0,idx)+receive+s.slice(idx);console.log('Inserted receive v3.')}else console.log('chat handler anchor not found.')}
if(!s.includes('SERVER_OWNED_MONSTER_SKIP_LOCAL_AI')){s=s.replace('if (!m.alive) return;\n      if (m.hurt > 0) m.hurt--;','if (!m.alive) return;\n      if (m.hurt > 0) m.hurt--;\n      if (m.serverOwned) { m.animTimer = (m.animTimer || 0) + 1; if (m.animTimer > 12) { m.animTimer = 0; m.animFrame = ((m.animFrame || 0) + 1) % 4; } // SERVER_OWNED_MONSTER_SKIP_LOCAL_AI\n        return; }');console.log('Server-owned monsters skip local AI.')}
if(s.includes('function updateChests(') && !s.includes('SERVER_FIELD_CHEST_REQUEST_V3')){s=s.replace('ch.opened = true;\n      syncChestOpen(ch);','if (syncChestOpen(ch)) { ch.opened = true; } else { ch.opened = true; }\n      // SERVER_FIELD_CHEST_REQUEST_V3');s=s.replace('ch.opened = true;\n      if (ch.reward.kind === "gold")','if (syncChestOpen(ch)) { ch.opened = true; } else { ch.opened = true; }\n      // SERVER_FIELD_CHEST_REQUEST_V3\n      if (ch.reward.kind === "gold")');console.log('Patched chest request.')}
if(!s.includes('function drawMonsterSpriteV3(')){const draw=`
function drawMonsterSpriteV3(ctx, m, x, y, sz, tick) { const fam=m.family||"slime",body=m.hurt>0?"#ffffff":(m.color||"#4ade80"); ctx.save(); ctx.fillStyle=body; if(fam==="slime"){ctx.beginPath();ctx.ellipse(x,y,sz*.38,sz*.28,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#111827";ctx.fillRect(x-sz*.14,y-sz*.03,4,4);ctx.fillRect(x+sz*.1,y-sz*.03,4,4);} else {ctx.beginPath();ctx.arc(x,y,sz*.32,0,Math.PI*2);ctx.fill();ctx.fillStyle="#111827";ctx.fillRect(x-sz*.11,y-sz*.06,5,5);ctx.fillRect(x+sz*.06,y-sz*.06,5,5);} ctx.restore(); }
`;idx=s.indexOf('function BarUI(');if(idx>=0){s=s.slice(0,idx)+draw+'\n'+s.slice(idx);console.log('Inserted drawMonsterSpriteV3.')} }
s=s.replace(/drawMonsterSprite\(ctx, m, x, y \+ bob, sz, s\.tick\);/g,'drawMonsterSpriteV3(ctx, m, x, y + bob, sz, s.tick);');
fs.writeFileSync(appPath,s,'utf8');console.log('Saved App.jsx:',appPath);console.log('Done.');
