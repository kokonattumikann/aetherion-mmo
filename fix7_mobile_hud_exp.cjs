// fix7_mobile_hud_exp.cjs
// Adds mobile HUD (HP/MP/EXP/Gold) and EXP bar to PC right panel.
const fs = require('fs');
const path = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(path)) { console.error('App.jsx not found:', path); process.exit(1); }
let s = fs.readFileSync(path, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${path}.bak_fix7_${stamp}`;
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

// 1) Add EXP bar to existing PC status panel if missing.
if (!s.includes('label="EXP"')) {
  const mpLine = '<BarUI label="MP" cur={ui.mp} max={ui.maxMp} color="#818cf8" />';
  if (s.includes(mpLine)) {
    s = s.replace(mpLine, mpLine + '\n    <BarUI label="EXP" cur={ui.exp} max={ui.expToNext} color="#f97316" />');
    console.log('Added EXP bar after MP bar.');
  } else {
    console.log('MP BarUI line not found; EXP bar was not inserted automatically.');
  }
} else {
  console.log('EXP bar already exists.');
}

// 2) Add mobile HUD before mobile touch controls.
if (!s.includes('MOBILE_STATUS_HUD')) {
  const hud = `
{/* MOBILE_STATUS_HUD */}
{ui && (
  <div
    style={{
      position: "fixed",
      top: 8,
      right: 10,
      zIndex: 9998,
      display: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "block" : "none",
      width: 220,
      padding: "8px 10px",
      borderRadius: 14,
      background: "rgba(0,0,0,0.55)",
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
    <BarUI
      label="HP"
      cur={ui.hp}
      max={ui.maxHp}
      color={ui.hp / ui.maxHp > 0.5 ? "#4ade80" : ui.hp / ui.maxHp > 0.25 ? "#fbbf24" : "#ef4444"}
    />
    <BarUI label="MP" cur={ui.mp} max={ui.maxMp} color="#818cf8" />
    <BarUI label="EXP" cur={ui.exp} max={ui.expToNext} color="#f97316" />
  </div>
)}
`;
  const marker = '{/* MOBILE_TOUCH_CONTROLS */}';
  const idx = s.indexOf(marker);
  if (idx >= 0) {
    s = s.slice(0, idx) + hud + '\n' + s.slice(idx);
    console.log('Inserted mobile status HUD before touch controls.');
  } else {
    const panel = '<div ref={panelRef}';
    const pidx = s.indexOf(panel);
    if (pidx >= 0) {
      s = s.slice(0, pidx) + hud + '\n' + s.slice(pidx);
      console.log('Inserted mobile status HUD before right panel.');
    } else {
      console.log('Could not find insertion point for mobile HUD.');
    }
  }
} else {
  console.log('Mobile status HUD already exists.');
}

fs.writeFileSync(path, s, 'utf8');
console.log('Saved:', path);
console.log('Done.');
