// fix16_bob_chest_loop_server_ai.cjs
// Fixes:
// 1) String monster id made bob NaN, so enemy body/HP were drawn at NaN and invisible.
// 2) updateChestsFix15 existed but was not called.
// 3) serverOwned monsters were still processed by local AI.
const fs=require('fs');
const appPath='C:/Users/kakik/aetherion-mmo/src/App.jsx';
if(!fs.existsSync(appPath)){console.error('App.jsx not found:',appPath);process.exit(1)}
let s=fs.readFileSync(appPath,'utf8');
const stamp=new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup=`${appPath}.bak_fix16_${stamp}`;
fs.writeFileSync(backup,s,'utf8');
console.log('Backup App.jsx:',backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);

// 1) Fix monster bob calculation for string IDs like "m_0".
let bobFixed=false;
const oldBob='const bob = Math.sin(s.tick * 0.08 + m.id) * 2;';
const newBob='const monsterPhase = typeof m.id === "number" ? m.id : String(m.id || "").split("").reduce((a, ch) => a + ch.charCodeAt(0), 0);\n    const bob = Math.sin(s.tick * 0.08 + monsterPhase) * 2;';
if(s.includes(oldBob)){
  s=s.replace(oldBob,newBob);
  bobFixed=true;
}
console.log(bobFixed?'Fixed monster bob NaN issue.':'Monster bob exact anchor not found or already fixed.');

// 2) Ensure serverOwned monsters skip local AI after hurt/slow decrement.
if(!s.includes('FIX16_SERVER_OWNED_SKIP_LOCAL_AI')){
  const anchor='if (m.slow > 0) m.slow--;';
  if(s.includes(anchor)){
    s=s.replace(anchor, anchor+`\n      if (m.serverOwned) {\n        // FIX16_SERVER_OWNED_SKIP_LOCAL_AI\n        m.animTimer = (m.animTimer || 0) + 1;\n        if (m.animTimer > 12) { m.animTimer = 0; m.animFrame = ((m.animFrame || 0) + 1) % 4; }\n        return;\n      }`);
    console.log('Inserted serverOwned local AI skip.');
  } else {
    console.log('Could not find slow decrement anchor for serverOwned skip.');
  }
} else console.log('serverOwned local AI skip already exists.');

// 3) Ensure updateChestsFix15 is actually called from update loop.
if(!s.includes('updateChestsFix15();')){
  let changed=false;
  const re=/([\n\r]\s*)updateMonsters\(\);\s*([\n\r]\s*)updateProjectiles\(\);/;
  if(re.test(s)){
    s=s.replace(re,(m,a,b)=>`${a}updateChestsFix15();${a}updateMonsters();${b}updateProjectiles();`);
    changed=true;
  }
  if(!changed){
    const idx=s.indexOf('    updateMonsters();');
    if(idx>=0){
      s=s.slice(0,idx)+'    updateChestsFix15();\n'+s.slice(idx);
      changed=true;
    }
  }
  console.log(changed?'Inserted updateChestsFix15() call.':'Could not insert updateChestsFix15() call.');
} else console.log('updateChestsFix15() call already exists.');

// 4) If updateChestsFix15 function somehow missing, add a minimal version.
if(!s.includes('function updateChestsFix15(')){
const chest=`
function updateChestsFix15() {
  const st = stateRef.current; if (!st || !st.player) return;
  const list = st.chests || st.field?.chests || [];
  const p = st.player;
  list.forEach((ch) => {
    if (!ch || ch.opened) return;
    if (dist(p.x, p.y, ch.x, ch.y) < TILE * 1.15) {
      ch.opened = true;
      if (typeof syncChestOpen === "function" && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        syncChestOpen(ch);
        spawnFloatingText(st, ch.x, ch.y - 24, "CHEST!", "#ffd700");
        return;
      }
      if (ch.reward?.kind === "gold") { p.gold += ch.reward.gold || 0; spawnFloatingText(st, ch.x, ch.y - 24, "+" + (ch.reward.gold || 0) + "G", "#ffd700"); }
      if (ch.reward?.kind === "item") { const item = ITEM_TYPES[ch.reward.itemIndex || 0] || ITEM_TYPES[0]; const ex = st.inventory.find((i)=>i.name===item.name); if(ex) ex.qty += ch.reward.qty || 1; else st.inventory.push({...item, qty: ch.reward.qty || 1}); spawnFloatingText(st, ch.x, ch.y - 24, item.name + " GET", "#4ade80"); }
    }
  });
}
`;
  const idx=s.indexOf('function updateMonsters()');
  if(idx>=0){s=s.slice(0,idx)+chest+'\n'+s.slice(idx); console.log('Inserted missing minimal updateChestsFix15 function.');}
}

fs.writeFileSync(appPath,s,'utf8');
console.log('Saved App.jsx:',appPath);
console.log('Done.');
