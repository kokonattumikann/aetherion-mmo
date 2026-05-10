// fix29_fix_inline_comment_parse.cjs
// Fixes parse error caused by inline line comments inserted into one-line if blocks.
// Example broken code:
//   if(dd>0) { ... } // FIX28_SYNC_HIT_PARTICLES } }
// The // comment hides the remaining closing braces, so JSX/JS parser fails later.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) {
  console.error('App.jsx not found:', appPath);
  process.exit(1);
}
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const backup = `${appPath}.bak_fix29_${stamp}`;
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

// 1) Convert problematic line comments to block comments so closing braces after the marker are not swallowed.
if (s.includes('// FIX28_SYNC_HIT_PARTICLES')) {
  s = s.replaceAll('// FIX28_SYNC_HIT_PARTICLES', '/* FIX28_SYNC_HIT_PARTICLES */');
  console.log('Converted FIX28_SYNC_HIT_PARTICLES line comments to block comments.');
  changed = true;
}

// 2) Same issue can occur inside JSX style objects if a trailing line comment is placed before more properties.
if (s.includes('// FIX28_WEAPON_RARITY_BADGE')) {
  s = s.replaceAll('// FIX28_WEAPON_RARITY_BADGE', '/* FIX28_WEAPON_RARITY_BADGE */');
  console.log('Converted FIX28_WEAPON_RARITY_BADGE line comments to block comments.');
  changed = true;
}

// 3) Defensive cleanup: if exact broken monsterState one-liners still exist, ensure braces remain outside comments.
s = s.replace(/\}\s*\/\* FIX28_SYNC_HIT_PARTICLES \*\/\s*\}\s*\}/g, '} /* FIX28_SYNC_HIT_PARTICLES */ } }');

fs.writeFileSync(appPath, s, 'utf8');
console.log(changed ? 'fix29 applied.' : 'No known inline-comment parse issue found. If error remains, send the newest screenshot/line.');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
