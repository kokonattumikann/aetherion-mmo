// fix24_remove_bad_weapon_hud.cjs
// Emergency fix for JSX parse error at App.jsx around weapon HUD.
// Removes the malformed desktop weapon HUD fragment created by fix22/fix23.
// Keeps weapon system itself; only removes broken HUD display piece.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) {
  console.error('App.jsx not found:', appPath);
  process.exit(1);
}
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const backup = `${appPath}.bak_fix24_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);

function decode(t) {
  let o = t;
  for (let i = 0; i < 3; i++) {
    const b = o;
    o = o
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'");
    if (o === b) break;
  }
  return o;
}
s = decode(s);
let changed = false;

// 1) Remove malformed weapon HUD fragment that appears immediately after gold div.
// The bad fragment looks like:
// {ui?.weapon && <div style={{ color: "#fbbf24", fontWeight: 900, marginLeft: 8 }}>{ui.weapon.icon} {ui.weapon.name}</div>}
const exactBad = '{ui?.weapon && <div style={{ color: "#fbbf24", fontWeight: 900, marginLeft: 8 }}>{ui.weapon.icon} {ui.weapon.name}</div>}';
if (s.includes(exactBad)) {
  s = s.replaceAll(exactBad, '');
  console.log('Removed exact malformed desktop weapon HUD fragment.');
  changed = true;
}

// 2) Defensive removal if spacing differs.
const badRe = /\{ui\?\.weapon\s*&&\s*<div\s+style=\{\{\s*color:\s*"#fbbf24",\s*fontWeight:\s*900,\s*marginLeft:\s*8\s*\}\}>\{ui\.weapon\.icon\}\s*\{ui\.weapon\.name\}<\/div>\}/g;
if (badRe.test(s)) {
  s = s.replace(badRe, '');
  console.log('Removed malformed desktop weapon HUD fragment by regex.');
  changed = true;
}

// 3) Fix any leftover accidental "}</div>" / brace issues around the gold header line.
// Keep this conservative: do not alter normal JSX unless the known gold+weapon broken pattern is present.
const brokenGoldRe = /(\{ui\s*&&\s*<div\s+style=\{\{\s*marginLeft:\s*"auto",\s*color:\s*"#ffd700",\s*fontWeight:\s*900\s*\}\}>\{"\\uD83D\\uDCB0"\}\{ui\.gold\}G<\/div>)\s*\}/g;
// This pattern is valid as-is if it closes the ui && block. Leave it alone.

// 4) Add a safe weapon display in the inventory section instead, if possible, not inside the fragile header.
if (!s.includes('FIX24_SAFE_WEAPON_DISPLAY')) {
  const invTitle = '<div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 8 }}>インベントリ（クリックで使用）</div>';
  if (s.includes(invTitle)) {
    const safe = invTitle + `
    {/* FIX24_SAFE_WEAPON_DISPLAY */}
    {ui?.weapon && (
      <div style={{ marginBottom: 8, padding: 8, borderRadius: 10, background: "rgba(251,191,36,0.10)", border: "1px solid rgba(251,191,36,0.22)", color: "#fbbf24", fontWeight: 900 }}>
        装備中: {ui.weapon.icon} {ui.weapon.name} / ATK+{ui.weapon.atk}
      </div>
    )}`;
    s = s.replace(invTitle, safe);
    console.log('Inserted safe desktop weapon display in inventory panel.');
    changed = true;
  } else {
    console.log('Inventory title anchor not found; skipped safe weapon display.');
  }
}

fs.writeFileSync(appPath, s, 'utf8');
console.log(changed ? 'fix24 applied.' : 'No known bad fragment found. If the error remains, send the newest error screenshot.');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
