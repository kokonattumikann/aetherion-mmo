// fix23_fix_weapon_hud_syntax.cjs
// Fixes JSX parse error caused by malformed weapon HUD insertion after the gold display.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) {
  console.error('App.jsx not found:', appPath);
  process.exit(1);
}
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const backup = `${appPath}.bak_fix23_${stamp}`;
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

// Main fix: previous patch produced this invalid JSX:
// {ui && <div ...>{ui.gold}G</div>{ui?.weapon && <div ...>...</div>}
// It must be:
// {ui && <div ...>{ui.gold}G</div>}{ui?.weapon && <div ...>...</div>}
const bad = '</div>{ui?.weapon && <div style={{ color: "#fbbf24", fontWeight: 900, marginLeft: 8 }}>{ui.weapon.icon} {ui.weapon.name}</div>}';
const good = '</div>}{ui?.weapon && <div style={{ color: "#fbbf24", fontWeight: 900, marginLeft: 8 }}>{ui.weapon.icon} {ui.weapon.name}</div>}';
if (s.includes(bad)) {
  s = s.replaceAll(bad, good);
  console.log('Fixed malformed desktop weapon HUD JSX.');
  changed = true;
}

// More defensive regex for the same issue if spacing differs.
const re = /(\{ui\s*&&\s*<div\s+style=\{\{\s*marginLeft:\s*"auto",\s*color:\s*"#ffd700",\s*fontWeight:\s*900\s*\}\}>\{"\\uD83D\\uDCB0"\}\{ui\.gold\}G<\/div>)(\{ui\?\.weapon\s*&&)/g;
if (re.test(s)) {
  s = s.replace(re, '$1}$2');
  console.log('Applied defensive JSX brace fix for weapon HUD.');
  changed = true;
}

// If the desktop weapon HUD was inserted inside the header in a risky way, this is still valid JSX after the fix.
// But if multiple weapon HUD copies exist, keep only one marker to avoid clutter.
const marker = '{/* FIX22_WEAPON_HUD */}';
const first = s.indexOf(marker);
if (first >= 0) {
  const second = s.indexOf(marker, first + marker.length);
  if (second >= 0) {
    // Do not aggressively delete JSX blocks; just warn so the app is not broken by over-cleaning.
    console.log('Warning: multiple FIX22_WEAPON_HUD markers found. App should still compile, but HUD may show weapon twice.');
  }
}

fs.writeFileSync(appPath, s, 'utf8');
console.log(changed ? 'fix23 applied.' : 'No matching malformed JSX found. If the error remains, send the latest error line.');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
