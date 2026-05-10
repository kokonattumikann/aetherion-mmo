// fix22_weapons_mobile_chat.cjs
// Adds: weapon system + server chest weapon drops + mobile chat panel.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
if (!fs.existsSync(appPath)) { console.error('App.jsx not found:', appPath); process.exit(1); }
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
fs.writeFileSync(`${appPath}.bak_fix22_${stamp}`, s, 'utf8');
console.log('Backup App.jsx:', `${appPath}.bak_fix22_${stamp}`);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);
let changed=false;

// 1) Add weapon definitions after ITEM_TYPES.
if(!s.includes('const WEAPON_TYPES =')){
const weapons=`
const WEAPON_TYPES = [
  { name: "木の剣", icon: "🗡️", type: "weapon", atk: 3, price: 120, rarity: "common" },
  { name: "鉄の剣", icon: "⚔️", type: "weapon", atk: 8, price: 350, rarity: "rare" },
  { name: "魔法の杖", icon: "🔮", type: "weapon", atk: 6, price: 380, rarity: "rare" },
  { name: "狩人の弓", icon: "🏹", type: "weapon", atk: 7, price: 360, rarity: "rare" },
  { name: "盗賊の短剣", icon: "🗡️", type: "weapon", atk: 5, price: 280, rarity: "rare" },
  { name: "竜殺し", icon: "🐉", type: "weapon", atk: 20, price: 1600, rarity: "legendary" },
];
`;
const idx=s.indexOf('];', s.indexOf('const ITEM_TYPES'));
if(idx>=0){s=s.slice(0,idx+2)+'\n'+weapons+s.slice(idx+2);console.log('Inserted WEAPON_TYPES.');changed=true;}else console.log('ITEM_TYPES end not found.');
}

// 2) Add equip helper before useItem.
if(!s.includes('function equipWeaponFix22(')){
const helper=`
function equipWeaponFix22(item) {
  const st = stateRef.current;
  if (!st || !item || item.type !== "weapon") return;
  const p = st.player;
  const oldAtk = p.weapon?.atk || 0;
  p.atk = Math.max(1, p.atk - oldAtk + (item.atk || 0));
  p.weapon = { name: item.name, icon: item.icon, atk: item.atk || 0, rarity: item.rarity || "common" };
  spawnFloatingText(st, p.x, p.y - 45, item.name + " 装備! ATK+" + (item.atk || 0), "#fbbf24");
  spawnParticles(st, p.x, p.y, "#fbbf24", 14);
}

function addInventoryItemFix22(st, item, qty = 1) {
  if (!st || !item) return;
  if (item.type === "weapon") {
    const exists = st.inventory.find((i) => i.type === "weapon" && i.name === item.name);
    if (!exists) st.inventory.push({ ...item, qty: 1 });
    else spawnFloatingText(st, st.player.x, st.player.y - 45, item.name + " は所持済み", "#94a3b8");
    return;
  }
  const ex = st.inventory.find((i) => i.name === item.name && i.type !== "weapon");
  if (ex) ex.qty += qty;
  else st.inventory.push({ ...item, qty });
}
`;
const idx=s.indexOf('function useItem(idx)');
if(idx>=0){s=s.slice(0,idx)+helper+'\n'+s.slice(idx);console.log('Inserted weapon helpers.');changed=true;}else console.log('useItem anchor not found.');
}

// 3) Patch useItem to equip weapons.
if(!s.includes('FIX22_USEITEM_WEAPON')){
const anchor='const p = s.player;';
const idx=s.indexOf(anchor, s.indexOf('function useItem(idx)'));
if(idx>=0){
s=s.slice(0,idx+anchor.length)+`

  // FIX22_USEITEM_WEAPON
  if (item.type === "weapon") {
    equipWeaponFix22(item);
    return;
  }`+s.slice(idx+anchor.length);
console.log('Patched useItem for weapons.');changed=true;
}else console.log('useItem player anchor not found.');
}

// 4) Add player.weapon in initial player object.
if(!s.includes('weapon: null,')){
const anchor='inShop: false,';
if(s.includes(anchor)){s=s.replace(anchor, anchor+'\n          weapon: null,');console.log('Added player.weapon.');changed=true;}
}

// 5) Add weapon to UI state.
if(!s.includes('weapon: p.weapon')){
const anchor='inventory: s.inventory.map((x) => ({ ...x })),';
if(s.includes(anchor)){s=s.replace(anchor, anchor+'\n        weapon: p.weapon ? { ...p.weapon } : null,');console.log('Added weapon to UI snapshot.');changed=true;}
}

// 6) Patch chestReward handler to accept weapon rewards.
if(!s.includes('FIX22_CHEST_WEAPON_REWARD')){
const re=/if \(msg\.type === "chestReward" && st\) \{/;
if(re.test(s)){
s=s.replace(re,`if (msg.type === "chestReward" && st) {
        // FIX22_CHEST_WEAPON_REWARD
        if (msg.reward?.kind === "weapon") {
          const weapon = WEAPON_TYPES[msg.reward.weaponIndex || 0] || WEAPON_TYPES[0];
          addInventoryItemFix22(st, weapon, 1);
          spawnFloatingText(st, st.player.x, st.player.y - 65, weapon.name + " GET", "#fbbf24");
        }`);
console.log('Patched chestReward for weapons.');changed=true;
}else console.log('chestReward handler not found.');
}

// 7) Patch local chest fallback rewards to support weapon if present.
s=s.replace(/else if \(ch\.reward\?\.item\) \{/g, `else if (ch.reward?.kind === "weapon") { const weapon = WEAPON_TYPES[ch.reward.weaponIndex || 0] || WEAPON_TYPES[0]; addInventoryItemFix22(st, weapon, 1); spawnFloatingText(st, ch.x, ch.y - 24, weapon.name + " GET", "#fbbf24"); }
      else if (ch.reward?.item) {`);

// 8) Improve inventory buttons for weapons: no qty for weapons, show ATK on title/text if possible.
// Minimal visual tweak: existing inventory UI will show icon and x1; okay, but mobile title gets name.
// Add equipped weapon display near mobile/desktop HUD by inserting after gold labels if possible.
if(!s.includes('FIX22_WEAPON_HUD')){
const mobileGold='<span style={{ color: "#ffd700" }}>{"\\uD83D\\uDCB0"}{ui.gold}G</span>';
if(s.includes(mobileGold)){
s=s.replace(mobileGold,mobileGold+'\n      {/* FIX22_WEAPON_HUD */}\n      {ui.weapon && <span style={{ color: "#fbbf24", marginLeft: 8 }}>{ui.weapon.icon} ATK+{ui.weapon.atk}</span>}');
console.log('Added mobile weapon HUD.');changed=true;
}
const desktopGold='<div style={{ marginLeft: "auto", color: "#ffd700", fontWeight: 900 }}>{"\\uD83D\\uDCB0"}{ui.gold}G</div>';
if(s.includes(desktopGold)){
s=s.replace(desktopGold,desktopGold+'{ui?.weapon && <div style={{ color: "#fbbf24", fontWeight: 900, marginLeft: 8 }}>{ui.weapon.icon} {ui.weapon.name}</div>}');
console.log('Added desktop weapon HUD.');changed=true;
}
}

// 9) Mobile chat panel.
if(!s.includes('MOBILE_CHAT_PANEL_FIX22')){
const panel=`
{/* MOBILE_CHAT_PANEL_FIX22 */}
{ui && (
  <div
    style={{
      position: "fixed",
      left: 10,
      top: 122,
      zIndex: 9997,
      display: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "block" : "none",
      width: "min(300px, 62vw)",
      padding: 8,
      borderRadius: 12,
      background: "rgba(0,0,0,0.48)",
      border: "1px solid rgba(255,255,255,0.16)",
      backdropFilter: "blur(5px)",
      color: "#fff",
      fontFamily: "'Noto Sans JP', sans-serif",
    }}
  >
    <div style={{ maxHeight: 54, overflowY: "auto", fontSize: 10, marginBottom: 6 }}>
      {(ui.chat || []).slice(-3).map((c, i) => (
        <div key={i}><span style={{ color: "#93c5fd", fontWeight: 900 }}>{c.from}:</span> <span>{c.text}</span></div>
      ))}
    </div>
    <div style={{ display: "flex", gap: 4 }}>
      <input
        value={chatInput}
        onChange={(e) => setChatInput(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { sendChat(chatInput); setChatInput(""); } }}
        placeholder="チャット..."
        style={{ flex: 1, minWidth: 0, padding: "6px 8px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.10)", color: "#fff", fontSize: 12 }}
      />
      <button
        onPointerDown={(e) => { e.preventDefault(); sendChat(chatInput); setChatInput(""); }}
        style={{ padding: "6px 8px", borderRadius: 8, border: "none", background: "#7c3aed", color: "#fff", fontSize: 12, fontWeight: 900 }}
      >送</button>
    </div>
  </div>
)}
`;
const marker='{/* MOBILE_STATUS_HUD */}';
const idx=s.indexOf(marker);
if(idx>=0){s=s.slice(0,idx)+panel+'\n'+s.slice(idx);console.log('Inserted mobile chat panel.');changed=true;}else console.log('MOBILE_STATUS_HUD marker not found.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'fix22 applied.':'No changes or already applied.');
console.log('Saved App.jsx:',appPath);

// 10) Patch server reward() to sometimes return weapons.
if(fs.existsSync(serverPath)){
let sv=fs.readFileSync(serverPath,'utf8');
fs.writeFileSync(`${serverPath}.bak_fix22_${stamp}`, sv, 'utf8');
if(!sv.includes('weaponIndex')){
  // Replace the common reward function body in server.cjs.
  const rewardRe=/function reward\(\)\{const r=rnd\(\);if\(r<\.45\)return\{kind:'item',itemIndex:0,qty:1\};if\(r<\.75\)return\{kind:'item',itemIndex:1,qty:1\};if\(r<\.9\)return\{kind:'item',itemIndex:2,qty:1\};return\{kind:'gold',gold:ri\(25,120\)\}\}/;
  const rewardNew=`function reward(){const r=rnd();if(r<.38)return{kind:'item',itemIndex:0,qty:1};if(r<.62)return{kind:'item',itemIndex:1,qty:1};if(r<.76)return{kind:'item',itemIndex:2,qty:1};if(r<.94)return{kind:'gold',gold:ri(25,140)};return{kind:'weapon',weaponIndex:ri(0,5),qty:1}}`;
  if(rewardRe.test(sv)){
    sv=sv.replace(rewardRe,rewardNew);
    fs.writeFileSync(serverPath,sv,'utf8');
    console.log('Patched server chest rewards to include weapons.');
  } else console.log('Server reward() pattern not found; server weapon drops skipped.');
} else console.log('Server already has weapon rewards.');
}else console.log('server.cjs not found; skipped server weapon rewards.');
console.log('Done.');
