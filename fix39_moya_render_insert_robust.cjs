// fix39_moya_render_insert_robust.cjs
// Robustly inserts the real moya render after the floatingTexts.forEach callback.
// This fixes the previous "Could not find floatingTexts block end" problem.
// It also removes any forced/debug player-right moya blocks.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) {
  console.error('App.jsx not found:', appPath);
  process.exit(1);
}
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const backup = `${appPath}.bak_fix39_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s = decode(s);
let changed = false;

// 1) Remove debug forced moya blocks if any remain.
const debugPatterns = [
  /\n\s*\/\/ ===== FIX35_FORCE_MOYA_DEBUG[\s\S]*?\/\/ ===== FIX35_FORCE_MOYA_DEBUG =====\s*/g,
  /\n\s*\/\/ ===== FIX35_FORCE_MOYA_DEBUG \(CORRECT\) =====[\s\S]*?\/\/ ===== FIX35_FORCE_MOYA_DEBUG =====\s*/g,
  /\n\s*\{\s*const mx = p\.x - cam\.x \+ 80;[\s\S]*?ctx\.restore\(\);\s*\}\s*/g,
];
for (const re of debugPatterns) {
  if (re.test(s)) {
    s = s.replace(re, '\n');
    changed = true;
    console.log('Removed debug/forced moya block.');
  }
}

// 2) Ensure spawnWarnings from state are applied.
if (!s.includes('FIX39_APPLY_SPAWN_WARNINGS_STATE')) {
  const anchor = 'st.serverWorld = { ...(st.serverWorld || {}), ...msg };';
  const insert = `st.serverWorld = { ...(st.serverWorld || {}), ...msg };
  // FIX39_APPLY_SPAWN_WARNINGS_STATE
  if (Array.isArray(msg.spawnWarnings)) {
    const nowFix39 = Date.now();
    st.spawnWarnings = msg.spawnWarnings
      .filter((w) => (w.mode || st.mode || "dungeon") === (st.mode || "field"))
      .map((w) => ({
        id: w.id,
        x: w.x,
        y: w.y,
        until: nowFix39 + (w.ms || Math.max(500, (w.until || nowFix39) - nowFix39)),
      }));
  }`;
  if (s.includes(anchor)) {
    s = s.replace(anchor, insert);
    changed = true;
    console.log('Inserted spawnWarnings state apply in applyServerWorld.');
  } else {
    console.log('Warning: applyServerWorld serverWorld anchor not found. Existing handlers may still apply spawnWarnings.');
  }
}

// 3) Insert real moya render after floatingTexts.forEach using brace matching.
if (!s.includes('FIX39_REAL_MOYA_AFTER_FLOATING_TEXTS')) {
  const marker = 's.floatingTexts.forEach((ft) => {';
  const start = s.indexOf(marker);
  if (start < 0) {
    console.error('Could not find floatingTexts.forEach marker.');
    process.exit(2);
  }
  const openBrace = s.indexOf('{', start);
  let depth = 0;
  let end = -1;
  let inStr = null;
  let esc = false;
  let inLineComment = false;
  let inBlockComment = false;
  for (let i = openBrace; i < s.length; i++) {
    const ch = s[i], nx = s[i+1];
    if (inLineComment) { if (ch === '\n') inLineComment = false; continue; }
    if (inBlockComment) { if (ch === '*' && nx === '/') { inBlockComment = false; i++; } continue; }
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === inStr) { inStr = null; continue; }
      continue;
    }
    if (ch === '/' && nx === '/') { inLineComment = true; i++; continue; }
    if (ch === '/' && nx === '*') { inBlockComment = true; i++; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
    if (ch === '{') depth++;
    if (ch === '}') {
      depth--;
      if (depth === 0) {
        // expect callback close: }); after this brace
        const tail = s.slice(i, i + 20);
        const m = tail.match(/^}\s*\);/);
        if (m) { end = i + m[0].length; }
        else { end = i + 1; }
        break;
      }
    }
  }
  if (end < 0) {
    console.error('Could not find end of floatingTexts.forEach callback.');
    process.exit(3);
  }
  const render = `

  // FIX39_REAL_MOYA_AFTER_FLOATING_TEXTS
  if (s.spawnWarnings && s.spawnWarnings.length) {
    const nowFix39 = Date.now();
    s.spawnWarnings = s.spawnWarnings.filter((w) => w.until > nowFix39);
    s.spawnWarnings.forEach((w) => {
      const mx = w.x - cam.x;
      const my = w.y - cam.y;
      if (mx < -TILE || mx > BASE_W + TILE || my < -TILE || my > BASE_H + TILE) return;
      const pulse = 0.6 + Math.sin(s.tick * 0.25) * 0.25;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = "rgba(168,85,247,0.45)";
      ctx.beginPath();
      ctx.ellipse(mx, my + 10, TILE * 0.7, TILE * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(216,180,254,0.95)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(mx, my, TILE * 0.4 + Math.sin(s.tick * 0.18) * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "rgba(0,0,0,0.8)";
      ctx.lineWidth = 4;
      ctx.strokeText("もや...", mx, my - 26);
      ctx.fillText("もや...", mx, my - 26);
      ctx.restore();
    });
  }
`;
  s = s.slice(0, end) + render + s.slice(end);
  changed = true;
  console.log('Inserted real moya render after floatingTexts.forEach using brace matching.');
}

fs.writeFileSync(appPath, s, 'utf8');
console.log(changed ? 'fix39 applied.' : 'No changes made or already applied.');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
