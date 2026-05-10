// fix35_force_moya_debug.cjs
// Debug only: force-draw a visible "もや..." near the player every frame.
// This checks whether the render path can draw the moya effect at all.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) {
  console.error('App.jsx not found:', appPath);
  process.exit(1);
}
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${appPath}.bak_fix35_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);

if (s.includes('FIX35_FORCE_MOYA_DEBUG')) {
  console.log('FIX35_FORCE_MOYA_DEBUG already exists. No changes.');
  process.exit(0);
}

const debugCode = `

  // ===== FIX35_FORCE_MOYA_DEBUG =====
  // Debug: force-visible moya near the player. Remove after testing.
  if (p && cam) {
    const mx = p.x - cam.x + 80;
    const my = p.y - cam.y;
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
  }
  // ===== FIX35_FORCE_MOYA_DEBUG =====
`;

let changed=false;

// Best insertion point: after const cam = s.camera; inside render(ctx)
const camLine = 'const cam = s.camera;';
let idx = s.indexOf(camLine);
if (idx >= 0) {
  const insertAt = idx + camLine.length;
  s = s.slice(0, insertAt) + debugCode + s.slice(insertAt);
  changed=true;
  console.log('Inserted forced moya after const cam = s.camera;.');
} else {
  // Fallback: after const p = s.player;
  const pLine = 'const p = s.player;';
  idx = s.indexOf(pLine);
  if (idx >= 0) {
    const insertAt = idx + pLine.length;
    s = s.slice(0, insertAt) + `\n  const cam = s.camera;` + debugCode + s.slice(insertAt);
    changed=true;
    console.log('Inserted forced moya after const p = s.player; with fallback cam declaration.');
  } else {
    // Fallback 2: before tile render loop in render
    const tileAnchor = 'const startCol = Math.floor(cam.x / TILE);';
    idx = s.indexOf(tileAnchor);
    if (idx >= 0) {
      s = s.slice(0, idx) + debugCode + s.slice(idx);
      changed=true;
      console.log('Inserted forced moya before tile render loop.');
    }
  }
}

if(!changed){
  console.error('Could not find insertion point. Try searching for: const cam = s.camera;');
  process.exit(2);
}

fs.writeFileSync(appPath, s, 'utf8');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
