// fix28_ui_spawn_fx_drops_weapons.cjs
// Adds/polishes:
// - Move mobile HUD/chat button slightly down from fix27.
// - Dungeon respawn warning "もやもや" before respawn.
// - Spawn hit particles on all clients when attacks are synced.
// - Direct item drops from monsters in addition to chest drops.
// - Weapon rarity/class restrictions.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}

// ===== App.jsx =====
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:', appPath); process.exit(1); }
backup(appPath,'fix28');
let s=decode(fs.readFileSync(appPath,'utf8'));
let appChanged=false;

// 1) Move mobile HUD/chat button down by roughly 1.5 chat button heights.
const uiReplacements=[
  ['bottom: 252,\n      zIndex: 10000,','bottom: 198,\n      zIndex: 10000,'],
  ['bottom: ui.inShop ? 318 : 302,','bottom: ui.inShop ? 264 : 248,'],
  // if fix27 did not apply or user is on fix26 values, use softer values.
  ['bottom: 174,\n      zIndex: 10000,','bottom: 198,\n      zIndex: 10000,'],
  ['bottom: ui.inShop ? 172 : 176,','bottom: ui.inShop ? 264 : 248,'],
];
for(const [a,b] of uiReplacements){ if(s.includes(a)){ s=s.replaceAll(a,b); appChanged=true; } }

// 2) Add weapon restrictions/rarity fields if not already present.
if(s.includes('const WEAPON_TYPES =') && !s.includes('classReq: "mage"')){
  s=s.replace('{ name: "魔法の杖", icon: "🔮", type: "weapon", atk: 6, price: 380, rarity: "rare" }','{ name: "魔法の杖", icon: "🔮", type: "weapon", atk: 6, price: 380, rarity: "rare", classReq: "mage" }');
  s=s.replace('{ name: "狩人の弓", icon: "🏹", type: "weapon", atk: 7, price: 360, rarity: "rare" }','{ name: "狩人の弓", icon: "🏹", type: "weapon", atk: 7, price: 360, rarity: "rare", classReq: "archer" }');
  s=s.replace('{ name: "盗賊の短剣", icon: "🗡️", type: "weapon", atk: 5, price: 280, rarity: "rare" }','{ name: "盗賊の短剣", icon: "🗡️", type: "weapon", atk: 5, price: 280, rarity: "rare", classReq: "rogue" }');
  s=s.replace('{ name: "竜殺し", icon: "🐉", type: "weapon", atk: 20, price: 1600, rarity: "legendary" }','{ name: "竜殺し", icon: "🐉", type: "weapon", atk: 20, price: 1600, rarity: "legendary", classReq: "warrior" }');
  console.log('Added class requirements to weapons.');
  appChanged=true;
}

// 3) Enforce weapon class restrictions in equipWeaponFix22.
if(s.includes('function equipWeaponFix22(item)') && !s.includes('FIX28_WEAPON_CLASS_REQ')){
  const anchor='const p = st.player;';
  const idx=s.indexOf(anchor, s.indexOf('function equipWeaponFix22(item)'));
  if(idx>=0){
    s=s.slice(0,idx+anchor.length)+`
  // FIX28_WEAPON_CLASS_REQ
  if (item.classReq && p.class !== item.classReq) {
    const label = { warrior: "戦士", mage: "魔法使い", archer: "狩人", rogue: "盗賊" }[item.classReq] || item.classReq;
    spawnFloatingText(st, p.x, p.y - 45, label + "専用装備!", "#f87171");
    return;
  }`+s.slice(idx+anchor.length);
    console.log('Patched weapon class restriction check.');
    appChanged=true;
  }
}

// 4) Better weapon inventory badge: add rarity color if possible, by simple existing background replacement.
if(!s.includes('FIX28_WEAPON_RARITY_BADGE')){
  const old='background: it.type === "weapon" ? "rgba(251,191,36,0.14)" : "rgba(255,255,255,0.09)",';
  const neu='background: it.type === "weapon" ? (it.rarity === "legendary" ? "rgba(249,115,22,0.26)" : it.rarity === "rare" ? "rgba(59,130,246,0.22)" : "rgba(251,191,36,0.14)") : "rgba(255,255,255,0.09)", // FIX28_WEAPON_RARITY_BADGE';
  if(s.includes(old)){s=s.replace(old,neu); appChanged=true; console.log('Patched weapon rarity inventory colors.');}
}

// 5) Receive itemDrop and spawnWarning.
if(!s.includes('FIX28_ITEM_DROP_RECEIVE')){
  const re=/if \(msg\.type === "reward" && st\) \{/;
  if(re.test(s)){
    s=s.replace(re,`if (msg.type === "itemDrop" && st) {
        // FIX28_ITEM_DROP_RECEIVE
        const item = ITEM_TYPES[msg.itemIndex || 0] || ITEM_TYPES[0];
        if (typeof addInventoryItemFix22 === "function") addInventoryItemFix22(st, item, msg.qty || 1);
        else {
          const ex = st.inventory.find((i) => i.name === item.name);
          if (ex) ex.qty += msg.qty || 1; else st.inventory.push({ ...item, qty: msg.qty || 1 });
        }
        spawnFloatingText(st, st.player.x, st.player.y - 70, item.name + " DROP", "#4ade80");
      }
      if (msg.type === "spawnWarning" && st) {
        st.spawnWarnings = st.spawnWarnings || [];
        st.spawnWarnings.push({ id: msg.id, x: msg.x, y: msg.y, until: Date.now() + (msg.ms || 3000) });
      }
      if (msg.type === "reward" && st) {`);
    console.log('Inserted itemDrop/spawnWarning receive handlers.');
    appChanged=true;
  } else console.log('reward handler anchor not found for itemDrop/spawnWarning.');
}

// 6) Particles for synced hits: add spawnParticles when monsterState arrives.
if(!s.includes('FIX28_SYNC_HIT_PARTICLES')){
  const target='if(dd>0) spawnFloatingText(st,mm.x,mm.y-24,"-"+dd,"#e2e8f0");';
  if(s.includes(target)){
    s=s.replaceAll(target,'if(dd>0) { spawnFloatingText(st,mm.x,mm.y-24,"-"+dd,"#e2e8f0"); spawnParticles(st, mm.x, mm.y, "#e2e8f0", 10); } // FIX28_SYNC_HIT_PARTICLES');
    console.log('Patched synced hit particles.');
    appChanged=true;
  } else console.log('monsterState damage text anchor not found for particles.');
}

// 7) Render spawn warning moemoe/mist before monsters.
if(!s.includes('FIX28_SPAWN_WARNING_RENDER')){
  const anchor='  // monsters\n  s.monsters.forEach((m) => {';
  const render=`  // FIX28_SPAWN_WARNING_RENDER
  if (s.spawnWarnings) {
    const nowFix28 = Date.now();
    s.spawnWarnings = s.spawnWarnings.filter((w) => w.until > nowFix28);
    s.spawnWarnings.forEach((w) => {
      const x = w.x - cam.x;
      const y = w.y - cam.y;
      const pulse = 0.55 + Math.sin(s.tick * 0.22) * 0.25;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = "rgba(168,85,247,0.35)";
      ctx.beginPath(); ctx.ellipse(x, y + 8, TILE * 0.55, TILE * 0.25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(216,180,254,0.8)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, TILE * 0.34 + Math.sin(s.tick * 0.16) * 4, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("もや...", x, y - 22);
      ctx.restore();
    });
  }

`;
  if(s.includes(anchor)){
    s=s.replace(anchor,render+anchor);
    console.log('Inserted spawn warning render.');
    appChanged=true;
  } else console.log('monster render anchor not found for spawn warning.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(appChanged?'App.jsx patched.':'App.jsx: no changes or already applied.');

// ===== server.cjs =====
if(!fs.existsSync(serverPath)){ console.log('server.cjs not found; server patch skipped.'); console.log('Done.'); process.exit(0); }
backup(serverPath,'fix28');
let sv=fs.readFileSync(serverPath,'utf8');
let serverChanged=false;

// 8) Respawn warning: when dungeon respawn is within 3 sec, broadcast once.
if(!sv.includes('FIX28_RESPAWN_WARNING')){
  const old=`if(m.mode==='dungeon' && m.respawnAt && Date.now()>=m.respawnAt){
        const rp=randomPass(map,mode);`;
  const neu=`if(m.mode==='dungeon' && m.respawnAt && Date.now()>=m.respawnAt){
        const rp=randomPass(map,mode);`;
  const warnAnchor=`if(m.mode==='dungeon' && m.respawnAt && Date.now()>=m.respawnAt){`;
  if(sv.includes(warnAnchor)){
    sv=sv.replace(warnAnchor,`if(m.mode==='dungeon' && m.respawnAt && !m.warnedRespawn && Date.now()>=m.respawnAt-3000){
        // FIX28_RESPAWN_WARNING
        m.warnedRespawn=true;
        broadcast({type:'spawnWarning',id:m.id,x:m.x,y:m.y,ms:3000},null);
      }
      if(m.mode==='dungeon' && m.respawnAt && Date.now()>=m.respawnAt){`);
    console.log('Patched respawn warning broadcast.');
    serverChanged=true;
  } else console.log('respawn anchor not found for warning.');
}

// 9) Reset warnedRespawn on respawn.
if(!sv.includes('m.warnedRespawn=false;')){
  const respawnLine='m.hp=m.maxHp; m.alive=true; m.respawnAt=0; m.nextWander=Date.now()+ri(1000,3000);';
  if(sv.includes(respawnLine)){
    sv=sv.replaceAll(respawnLine,'m.hp=m.maxHp; m.alive=true; m.respawnAt=0; m.warnedRespawn=false; m.nextWander=Date.now()+ri(1000,3000);');
    console.log('Patched respawn warning reset.');
    serverChanged=true;
  }
}

// 10) Direct item drop on monster kill.
if(!sv.includes('FIX28_DIRECT_ITEM_DROP')){
  const chestDropAnchor=`if(rnd()<0.18){
          const chestArr=String(m.id).startsWith('dm_')?dungeonChests:fieldChests;`;
  if(sv.includes(chestDropAnchor)){
    sv=sv.replace(chestDropAnchor,`// FIX28_DIRECT_ITEM_DROP
        if(rnd()<0.28){ send(ws,{type:'itemDrop',itemIndex:ri(0,2),qty:1}); }
        if(rnd()<0.18){
          const chestArr=String(m.id).startsWith('dm_')?dungeonChests:fieldChests;`);
    console.log('Patched direct item drops.');
    serverChanged=true;
  } else console.log('chest drop anchor not found for direct item drops.');
}

fs.writeFileSync(serverPath,sv,'utf8');
console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');
console.log('Done.');
