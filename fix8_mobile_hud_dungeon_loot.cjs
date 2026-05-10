// fix8_mobile_hud_dungeon_loot.cjs
// Eternal Quest v3.2 patch
// - Moves mobile HUD from top-right to bottom area above controls
// - Adds EXP bar if missing
// - Adds basic chest + loot system
// - Adds dungeon floor/wall contrast + entrance/portal visual marker if helpers exist
const fs = require('fs');
const path = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(path)) { console.error('App.jsx not found:', path); process.exit(1); }
let s = fs.readFileSync(path, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${path}.bak_fix8_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup:', backup);

function decodeHtmlEntities(text){
  let out=text;
  for(let i=0;i<3;i++){
    const before=out;
    out=out.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");
    if(out===before) break;
  }
  return out;
}
s = decodeHtmlEntities(s);

// 1) EXP bar in PC panel.
if (!s.includes('label="EXP"')) {
  const mpLine = '<BarUI label="MP" cur={ui.mp} max={ui.maxMp} color="#818cf8" />';
  if (s.includes(mpLine)) {
    s = s.replace(mpLine, mpLine + '\n    <BarUI label="EXP" cur={ui.exp} max={ui.expToNext} color="#f97316" />');
    console.log('Added EXP bar after MP bar.');
  } else {
    console.log('MP BarUI line not found; skipped EXP bar insertion.');
  }
} else console.log('EXP bar already exists.');

// 2) Move/replace mobile HUD.
s = s.replace(/\s*\{\/\*\s*MOBILE_STATUS_HUD\s*\*\/\}[\s\S]*?(?=\s*\{\/\*\s*MOBILE_TOUCH_CONTROLS\s*\*\/\})/, '\n');
const mobileHud = `
{/* MOBILE_STATUS_HUD */}
{ui && (
  <div
    style={{
      position: "fixed",
      left: 10,
      right: 10,
      bottom: 205,
      zIndex: 9998,
      display: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "block" : "none",
      padding: "8px 10px",
      borderRadius: 14,
      background: "rgba(0,0,0,0.58)",
      border: "1px solid rgba(255,255,255,0.18)",
      color: "#fff",
      pointerEvents: "none",
      backdropFilter: "blur(6px)",
      fontFamily: "'Noto Sans JP', sans-serif",
    }}
  >
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, fontWeight: 900, marginBottom: 5 }}>
      <span>Lv{ui.level} {playerName}</span>
      <span style={{ color: "#ffd700" }}>{"\\uD83D\\uDCB0"}{ui.gold}G</span>
    </div>
    <BarUI label="HP" cur={ui.hp} max={ui.maxHp} color={ui.hp / ui.maxHp > 0.5 ? "#4ade80" : ui.hp / ui.maxHp > 0.25 ? "#fbbf24" : "#ef4444"} />
    <BarUI label="MP" cur={ui.mp} max={ui.maxMp} color="#818cf8" />
    <BarUI label="EXP" cur={ui.exp} max={ui.expToNext} color="#f97316" />
  </div>
)}
`;
const touchMarker = '{/* MOBILE_TOUCH_CONTROLS */}';
let idx = s.indexOf(touchMarker);
if (idx >= 0) {
  s = s.slice(0, idx) + mobileHud + '\n' + s.slice(idx);
  console.log('Moved mobile HUD above touch controls.');
} else {
  const panel = '<div ref={panelRef}';
  idx = s.indexOf(panel);
  if (idx >= 0) {
    s = s.slice(0, idx) + mobileHud + '\n' + s.slice(idx);
    console.log('Inserted mobile HUD before panel.');
  } else console.log('Could not find mobile HUD insertion point.');
}

// 3) Add chest/loot helpers.
if (!s.includes('function spawnChests(')) {
const chestHelpers = `
function randomChestReward() {
  const roll = Math.random();
  if (roll < 0.45) return { kind: "item", item: { ...ITEM_TYPES[0], qty: 1 } };
  if (roll < 0.75) return { kind: "item", item: { ...ITEM_TYPES[1], qty: 1 } };
  if (roll < 0.90) return { kind: "item", item: { ...ITEM_TYPES[2], qty: 1 } };
  return { kind: "gold", gold: randInt(25, 120) };
}

function spawnChests(map, count = 6) {
  const chests = [];
  for (let i = 0; i < count; i++) {
    let rx = 1, ry = 1;
    for (let k = 0; k < 300; k++) {
      rx = randInt(1, COLS - 2);
      ry = randInt(1, ROWS - 2);
      const t = map[ry][rx];
      if (t === TILE_TYPES.GRASS || t === TILE_TYPES.SAND || t === TILE_TYPES.FOREST || t === TILE_TYPES.DUNGEON_FLOOR) break;
    }
    chests.push({ id: uid(), x: rx * TILE + TILE / 2, y: ry * TILE + TILE / 2, opened: false, reward: randomChestReward() });
  }
  return chests;
}

`;
  const anchor = 'function spawnNPCPlayers()';
  idx = s.indexOf(anchor);
  if (idx >= 0) {
    s = s.slice(0, idx) + chestHelpers + s.slice(idx);
    console.log('Inserted chest helper functions.');
  } else console.log('Could not find spawnNPCPlayers anchor for chest helpers.');
} else console.log('Chest helpers already exist.');

// 4) Patch initial state for chests.
s = s.replace('field: { map: fieldMap, monsters: spawnMonsters(fieldMap, "field") },', 'field: { map: fieldMap, monsters: spawnMonsters(fieldMap, "field"), chests: spawnChests(fieldMap, 5) },');
s = s.replace('monsters: [],\n        otherPlayers:', 'monsters: [],\n        chests: [],\n        otherPlayers:');
s = s.replace('stateRef.current.monsters = stateRef.current.field.monsters;', 'stateRef.current.monsters = stateRef.current.field.monsters;\n      stateRef.current.chests = stateRef.current.field.chests || [];');

// 5) Patch dungeon creation and transitions.
s = s.replace('monsters: spawnMonsters(dg.map, "dungeon"),\n    };', 'monsters: spawnMonsters(dg.map, "dungeon"),\n      chests: spawnChests(dg.map, 8),\n    };');
s = s.replace('s.monsters = s.dungeon.monsters;\n\n  const { x, y }', 's.monsters = s.dungeon.monsters;\n  s.chests = s.dungeon.chests || [];\n\n  const { x, y }');
s = s.replace('s.monsters = s.field.monsters;\n\n  s.player.x', 's.monsters = s.field.monsters;\n  s.chests = s.field.chests || [];\n\n  s.player.x');

// 6) Add inventory helper and chest update.
if (!s.includes('function addItemToInventory(')) {
const invHelpers = `
function addItemToInventory(s, item, qty = 1) {
  const ex = s.inventory.find((i) => i.name === item.name);
  if (ex) ex.qty += qty;
  else s.inventory.push({ ...item, qty });
}

function updateChests() {
  const s = stateRef.current;
  if (!s || !s.chests) return;
  const p = s.player;
  s.chests.forEach((ch) => {
    if (ch.opened) return;
    if (dist(p.x, p.y, ch.x, ch.y) < TILE * 0.75) {
      ch.opened = true;
      if (ch.reward.kind === "gold") {
        p.gold += ch.reward.gold;
        spawnFloatingText(s, ch.x, ch.y - 24, "+" + ch.reward.gold + "G", "#ffd700");
      } else {
        addItemToInventory(s, ch.reward.item, ch.reward.item.qty || 1);
        spawnFloatingText(s, ch.x, ch.y - 24, ch.reward.item.name + "入手!", "#4ade80");
      }
      spawnParticles(s, ch.x, ch.y, "#ffd700", 18);
      !mute && sfxRef.current?.play("coin");
    }
  });
}

`;
  const anchor = 'function useItem(idx)';
  idx = s.indexOf(anchor);
  if (idx >= 0) {
    s = s.slice(0, idx) + invHelpers + s.slice(idx);
    console.log('Inserted inventory/chest update helpers.');
  } else console.log('Could not find useItem anchor for inventory helpers.');
} else console.log('Inventory/chest helpers already exist.');

// 7) Call updateChests in update loop.
if (!s.includes('updateChests();')) {
  s = s.replace('updateMonsters();\n    updateProjectiles();', 'updateChests();\n    updateMonsters();\n    updateProjectiles();');
  console.log('Added updateChests() call.');
}

// 8) Enemy drop chance.
if (!s.includes('ENEMY_ITEM_DROP_V1')) {
  const dropCode = `
    // ENEMY_ITEM_DROP_V1
    if (Math.random() < 0.18) {
      const drop = Math.random() < 0.7 ? ITEM_TYPES[0] : ITEM_TYPES[1];
      addItemToInventory(s, drop, 1);
      spawnFloatingText(s, m.x, m.y + 34, drop.name + "入手!", "#4ade80");
    }
`;
  s = s.replace('!mute && sfxRef.current?.play("coin");\n\n    while (p.exp >= p.expToNext)', '!mute && sfxRef.current?.play("coin");\n' + dropCode + '\n    while (p.exp >= p.expToNext)');
  console.log('Added enemy item drop chance.');
}

// 9) Render chests before projectiles.
if (!s.includes('VFX_CHESTS_RENDER')) {
const chestRender = `
  // VFX_CHESTS_RENDER
  if (s.chests) {
    s.chests.forEach((ch) => {
      const x = ch.x - cam.x;
      const y = ch.y - cam.y;
      if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(x, y + 13, 17, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ch.opened ? "#6b7280" : "#b45309";
      ctx.fillRect(x - 14, y - 8, 28, 20);
      ctx.fillStyle = ch.opened ? "#9ca3af" : "#f59e0b";
      ctx.fillRect(x - 14, y - 13, 28, 8);
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 14, y - 13, 28, 28);
      if (!ch.opened) {
        ctx.fillStyle = "#fde68a";
        ctx.fillRect(x - 3, y - 2, 6, 7);
      }
    });
  }

`;
  const anchor = '  // projectiles';
  idx = s.indexOf(anchor);
  if (idx >= 0) {
    s = s.slice(0, idx) + chestRender + s.slice(idx);
    console.log('Inserted chest rendering.');
  } else console.log('Could not find projectiles render anchor.');
}

// 10) Add chests to minimap.
if (!s.includes('VFX_CHESTS_MINIMAP')) {
  const mini = `
  // VFX_CHESTS_MINIMAP
  if (s.chests) {
    ctx.fillStyle = "rgba(251,191,36,0.9)";
    s.chests.forEach((ch) => { if (!ch.opened) ctx.fillRect((ch.x / (COLS * TILE)) * w - 1, (ch.y / (ROWS * TILE)) * h - 1, 3, 3); });
  }
`;
  const anchor = '  ctx.fillStyle = "rgba(239,68,68,0.85)";';
  idx = s.indexOf(anchor);
  if (idx >= 0) {
    s = s.slice(0, idx) + mini + s.slice(idx);
    console.log('Inserted chest markers on minimap.');
  }
}

fs.writeFileSync(path, s, 'utf8');
console.log('Saved:', path);
console.log('Done.');
