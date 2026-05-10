// diagnose_app_render.cjs
// Run in C:\Users\kakik\aetherion-mmo with: node diagnose_app_render.cjs
// This does NOT modify App.jsx. It only prints where the active render/update code is.
const fs = require('fs');
const path = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(path)) { console.error('App.jsx not found:', path); process.exit(1); }
const s = fs.readFileSync(path, 'utf8');
const lines = s.split(/\r?\n/);
function escRe(x){ return x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); }
function countStr(k){ const re = new RegExp(escRe(k),'g'); const m=s.match(re); return m?m.length:0; }
function lineOf(substr){ const i=s.indexOf(substr); if(i<0)return -1; return s.slice(0,i).split(/\r?\n/).length; }
function printAround(substr, before=8, after=30){
  const ln=lineOf(substr);
  console.log('\n=== ' + substr + ' @ line ' + ln + ' ===');
  if(ln<0){ console.log('NOT FOUND'); return; }
  const start=Math.max(1,ln-before), end=Math.min(lines.length,ln+after);
  for(let i=start;i<=end;i++) console.log(String(i).padStart(5,' ')+': '+lines[i-1]);
}
console.log('=== Eternal Quest App.jsx diagnosis ===');
console.log('Total lines:', lines.length);
console.log('Markers/counts:');
[
  'FIX15_ENEMY_BODY_AFTER_SHADOW',
  'drawEnemyBodyAndHpFix15',
  'FIX14_VISIBLE_MONSTER_BODY',
  'drawVisibleMonsterBody',
  'SERVER_MONSTER_RENDER_REWRITE_V1',
  'VFX_MONSTER_SPRITE',
  's.monsters.forEach',
  'ctx.ellipse(x, y + sz * 0.35',
  'ctx.arc(x, y + bob - sz * 0.1',
  '// HP',
  'updateChestsFix15();',
  'updateChestsV2();',
  'updateChests();',
  'FIX15_CHEST_RENDER',
  'VFX_CHESTS_RENDER',
  'stateRef.current.chests',
  'fieldMonsters',
  'SERVER_WORLD_RECEIVE_V3',
].forEach(k=>console.log(' - '+k+': '+(s.includes(k)?'YES':'NO')+' count='+countStr(k)));
printAround('s.monsters.forEach((m)', 10, 90);
printAround('ctx.ellipse(x, y + sz * 0.35', 8, 55);
printAround('// HP', 8, 35);
printAround('function updateChestsFix15', 5, 60);
printAround('updateChestsFix15();', 8, 20);
printAround('function render(ctx)', 3, 20);
printAround('FIX15_CHEST_RENDER', 8, 50);
console.log('\n=== End diagnosis ===');
console.log('Copy the output from "=== Eternal Quest App.jsx diagnosis ===" to "=== End diagnosis ===" and send it.');
