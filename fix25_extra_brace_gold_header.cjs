// fix25_extra_brace_gold_header.cjs
// Fixes JSX parse error around PC side-panel header:
//   {ui && <div ...>{gold}</div>}}</div>
// should be:
//   {ui && <div ...>{gold}</div>}</div>
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) {
  console.error('App.jsx not found:', appPath);
  process.exit(1);
}
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const backup = `${appPath}.bak_fix25_${stamp}`;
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

// Most direct known broken fragment from the uploaded App.jsx.
const badExact = '<div style={{ fontWeight: 900 }}>{playerName}</div>{ui && <div style={{ marginLeft: "auto", color: "#ffd700", fontWeight: 900 }}>{"\\uD83D\\uDCB0"}{ui.gold}G</div>}}</div>';
const goodExact = '<div style={{ fontWeight: 900 }}>{playerName}</div>{ui && <div style={{ marginLeft: "auto", color: "#ffd700", fontWeight: 900 }}>{"\\uD83D\\uDCB0"}{ui.gold}G</div>}</div>';
if (s.includes(badExact)) {
  s = s.replace(badExact, goodExact);
  console.log('Fixed exact broken PC header gold JSX.');
  changed = true;
}

// Defensive regex: any gold header with double closing braces before </div>.
const re = /(\{ui\s*&&\s*<div\s+style=\{\{\s*marginLeft:\s*"auto",\s*color:\s*"#ffd700",\s*fontWeight:\s*900\s*\}\}>\{"\\uD83D\\uDCB0"\}\{ui\.gold\}G<\/div>)\}\}<\/div>/g;
if (re.test(s)) {
  s = s.replace(re, '$1}</div>');
  console.log('Fixed broken PC header gold JSX by regex.');
  changed = true;
}

// Extra defensive: if the file contains the literal substring G</div>}}</div> around the gold label, fix it.
const badSmall = '{"\\uD83D\\uDCB0"}{ui.gold}G</div>}}</div>';
const goodSmall = '{"\\uD83D\\uDCB0"}{ui.gold}G</div>}</div>';
if (s.includes(badSmall)) {
  s = s.replaceAll(badSmall, goodSmall);
  console.log('Fixed literal extra brace after gold label.');
  changed = true;
}

fs.writeFileSync(appPath, s, 'utf8');
console.log(changed ? 'fix25 applied.' : 'No known extra-brace pattern found. If error remains, send the newest line.');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
