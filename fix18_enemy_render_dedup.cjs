// fix18_enemy_render_dedup.cjs
// Removes duplicate enemy body/HP rendering that accumulated from older patches.
// Keeps the current working synced enemy body+HP renderer: drawEnemyBodyAndHpFix15(...)
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) {
  console.error('App.jsx not found:', appPath);
  process.exit(1);
}
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const backup = `${appPath}.bak_fix18_${stamp}`;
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

// 1) Remove old circle body draw after FIX15 body draw.
const oldCircleRe = /\n\s*ctx\.fillStyle\s*=\s*m\.hurt\s*>\s*0\s*\?\s*"#ffffff"\s*:\s*m\.color;\s*\n\s*ctx\.beginPath\(\);\s*\n\s*ctx\.arc\(x,\s*y\s*\+\s*bob\s*-\s*sz\s*\*\s*0\.1,\s*sz\s*\*\s*0\.38,\s*0,\s*Math\.PI\s*\*\s*2\);\s*\n\s*ctx\.fill\(\);\s*/g;
if (oldCircleRe.test(s)) {
  s = s.replace(oldCircleRe, '\n');
  console.log('Removed duplicate old circle enemy body.');
  changed = true;
} else {
  console.log('Old circle enemy body not found or already removed.');
}

// 2) Remove old FIX14 visible monster body call.
const fix14Re = /\n\s*\/\/\s*FIX14_VISIBLE_MONSTER_BODY\s*\n\s*drawVisibleMonsterBody\(ctx,\s*m,\s*x,\s*y\s*\+\s*bob\s*-\s*sz\s*\*\s*0\.08,\s*sz,\s*s\.tick\);\s*/g;
if (fix14Re.test(s)) {
  s = s.replace(fix14Re, '\n');
  console.log('Removed duplicate FIX14 enemy body call.');
  changed = true;
} else {
  console.log('FIX14 enemy body call not found or already removed.');
}

// 3) Remove old separate HP bar block. Fix15 renderer already draws HP.
const oldHpRe = /\n\s*\/\/\s*HP\s*\n\s*const\s+bw\s*=\s*sz\s*\*\s*0\.9,\s*bh\s*=\s*5;\s*\n\s*ctx\.fillStyle\s*=\s*"rgba\(0,0,0,0\.55\)";\s*\n\s*ctx\.fillRect\(x\s*-\s*bw\s*\/\s*2,\s*y\s*-\s*sz\s*\*\s*0\.62\s*\+\s*bob\s*-\s*2,\s*bw,\s*bh\);\s*\n\s*const\s+hpPct\s*=\s*Math\.max\(0,\s*Math\.min\(1,\s*m\.hp\s*\/\s*\(m\.maxHp\s*\|\|\s*1\)\)\);\s*\n\s*ctx\.fillStyle\s*=\s*hpPct\s*>\s*0\.5\s*\?\s*"#4ade80"\s*:\s*hpPct\s*>\s*0\.25\s*\?\s*"#fbbf24"\s*:\s*"#ef4444";\s*\n\s*ctx\.fillRect\(x\s*-\s*bw\s*\/\s*2,\s*y\s*-\s*sz\s*\*\s*0\.62\s*\+\s*bob\s*-\s*2,\s*bw\s*\*\s*hpPct,\s*bh\);\s*/g;
if (oldHpRe.test(s)) {
  s = s.replace(oldHpRe, '\n');
  console.log('Removed duplicate old HP bar.');
  changed = true;
} else {
  console.log('Old HP bar block not found or already removed.');
}

// 4) Remove old sprite call after HP. Fix15 renderer handles body; this prevents double drawing.
const oldSpriteRe = /\n\s*ctx\.font\s*=\s*`\$\{sz \* 0\.5\}px serif`;\s*\n\s*ctx\.textAlign\s*=\s*"center";\s*\n\s*ctx\.textBaseline\s*=\s*"middle";\s*\n\s*ctx\.fillStyle\s*=\s*"#fff";\s*\n\s*\/\/\s*VFX_MONSTER_SPRITE\s*\n\s*drawMonsterSpriteV3\(ctx,\s*m,\s*x,\s*y\s*\+\s*bob,\s*sz,\s*s\.tick\);\s*/g;
if (oldSpriteRe.test(s)) {
  s = s.replace(oldSpriteRe, '\n');
  console.log('Removed duplicate old sprite call.');
  changed = true;
} else {
  // fallback: remove only call/comment if font block differs
  const spriteOnlyRe = /\n\s*\/\/\s*VFX_MONSTER_SPRITE\s*\n\s*drawMonsterSpriteV3\(ctx,\s*m,\s*x,\s*y\s*\+\s*bob,\s*sz,\s*s\.tick\);\s*/g;
  if (spriteOnlyRe.test(s)) {
    s = s.replace(spriteOnlyRe, '\n');
    console.log('Removed duplicate sprite call only.');
    changed = true;
  } else {
    console.log('Duplicate sprite call not found or already removed.');
  }
}

// 5) Ensure the known-good Fix15 body call still exists.
if (!s.includes('drawEnemyBodyAndHpFix15(ctx, m, x, y + bob - sz * 0.08, sz, s.tick);')) {
  const shadow = 'ctx.ellipse(x, y + sz * 0.35, sz * 0.42, sz * 0.16, 0, 0, Math.PI * 2);\n    ctx.fill();';
  if (s.includes(shadow)) {
    s = s.replace(shadow, shadow + '\n\n    // FIX15_ENEMY_BODY_AFTER_SHADOW\n    drawEnemyBodyAndHpFix15(ctx, m, x, y + bob - sz * 0.08, sz, s.tick);');
    console.log('Reinserted Fix15 enemy body+HP draw.');
    changed = true;
  } else {
    console.log('Warning: Fix15 body draw was missing and shadow anchor was not found.');
  }
}

fs.writeFileSync(appPath, s, 'utf8');
console.log(changed ? 'Dedup patch applied.' : 'No duplicate render blocks changed.');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
