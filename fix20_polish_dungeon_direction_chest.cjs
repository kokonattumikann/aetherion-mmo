// fix20_polish_dungeon_direction_chest.cjs
// Fixes/polishes:
// - serverOwned enemies: avoid double/too-strong contact damage when online server already sends playerDamage
// - remote player facing: add direction arrow marker so up/down are clear
// - dungeon re-entry: use server dungeon map/entry if available to avoid spawning inside walls
// - chest reward text: show reward instead of just CHEST!
// - dragon/strong red enemy face overlay
const fs=require('fs');
const appPath='C:/Users/kakik/aetherion-mmo/src/App.jsx';
if(!fs.existsSync(appPath)){console.error('App.jsx not found:',appPath);process.exit(1)}
let s=fs.readFileSync(appPath,'utf8');
const stamp=new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup=`${appPath}.bak_fix20_${stamp}`;
fs.writeFileSync(backup,s,'utf8');
console.log('Backup App.jsx:',backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);
let changed=false;

// 1) Avoid too-strong/double enemy contact damage while online.
// If server v19+ is running, playerDamage comes from server. Local contact damage should only run offline.
if(!s.includes('FIX20_SERVER_OWNED_OFFLINE_ONLY_DAMAGE')){
  const re=/if \(m\.serverOwned\) \{[\s\S]*?FIX17_SERVER_OWNED_CONTACT_DAMAGE[\s\S]*?return;\s*\}/;
  const repl=`if (m.serverOwned) {
        // FIX20_SERVER_OWNED_OFFLINE_ONLY_DAMAGE
        m.animTimer = (m.animTimer || 0) + 1;
        if (m.animTimer > 12) { m.animTimer = 0; m.animFrame = ((m.animFrame || 0) + 1) % 4; }
        const onlineWorld = wsRef.current && wsRef.current.readyState === WebSocket.OPEN;
        if (!onlineWorld) {
          const cdServer = dist(p.x, p.y, m.x, m.y);
          if (cdServer < TILE * 0.9 && p.invincible === 0 && s.tick % 90 === 0) {
            const defBonus = p.buffs.defUp > 0 ? 8 : 0;
            const rawAtk = Math.max(4, Math.round((m.atk || (8 + (m.level || 1) * 2.2)) * 0.65));
            const dmg = Math.max(1, rawAtk - (p.def + defBonus) + randInt(-2, 2));
            p.hp = Math.max(0, p.hp - dmg);
            p.invincible = 60;
            spawnFloatingText(s, p.x, p.y - 20, "-" + dmg, "#ef4444");
            spawnParticles(s, p.x, p.y, "#ef4444", 6);
            !mute && sfxRef.current?.play("hit");
          }
        }
        return;
      }`;
  if(re.test(s)){s=s.replace(re,repl);console.log('Patched serverOwned damage to offline-only/local fallback.');changed=true;}
  else console.log('serverOwned contact block not found; skipped damage tuning.');
}else console.log('serverOwned damage tuning already exists.');

// 2) Add helper: remote facing arrow + dragon face overlay.
if(!s.includes('function drawFacingArrowFix20(')){
const helpers=`
function drawFacingArrowFix20(ctx, x, y, dir, color = "#60a5fa") {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = "rgba(0,0,0,0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (dir === DIR.UP) { ctx.moveTo(x, y - 8); ctx.lineTo(x - 6, y + 5); ctx.lineTo(x + 6, y + 5); }
  else if (dir === DIR.DOWN) { ctx.moveTo(x, y + 8); ctx.lineTo(x - 6, y - 5); ctx.lineTo(x + 6, y - 5); }
  else if (dir === DIR.LEFT) { ctx.moveTo(x - 8, y); ctx.lineTo(x + 5, y - 6); ctx.lineTo(x + 5, y + 6); }
  else { ctx.moveTo(x + 8, y); ctx.lineTo(x - 5, y - 6); ctx.lineTo(x - 5, y + 6); }
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

function drawDragonFaceFix20(ctx, x, y, sz) {
  ctx.save();
  // horns
  ctx.fillStyle = "#fde68a";
  ctx.beginPath(); ctx.moveTo(x - sz*.16, y - sz*.22); ctx.lineTo(x - sz*.30, y - sz*.48); ctx.lineTo(x - sz*.03, y - sz*.27); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + sz*.16, y - sz*.22); ctx.lineTo(x + sz*.30, y - sz*.48); ctx.lineTo(x + sz*.03, y - sz*.27); ctx.fill();
  // eyes
  ctx.fillStyle = "#111827";
  ctx.fillRect(x - sz*.13, y - sz*.09, Math.max(4, sz*.08), Math.max(4, sz*.08));
  ctx.fillRect(x + sz*.05, y - sz*.09, Math.max(4, sz*.08), Math.max(4, sz*.08));
  // mouth
  ctx.fillStyle = "#7f1d1d";
  ctx.fillRect(x - sz*.12, y + sz*.12, sz*.24, Math.max(3, sz*.05));
  // small teeth
  ctx.fillStyle = "#fff7ed";
  ctx.fillRect(x - sz*.08, y + sz*.12, 3, 4);
  ctx.fillRect(x + sz*.05, y + sz*.12, 3, 4);
  ctx.restore();
}
`;
  const idx=s.indexOf('function BarUI(');
  if(idx>=0){s=s.slice(0,idx)+helpers+'\n'+s.slice(idx);console.log('Inserted direction arrow and dragon face helpers.');changed=true;}
  else console.log('BarUI anchor not found for helpers.');
}else console.log('Fix20 helpers already exist.');

// 3) Overlay dragon face after current enemy body draw.
if(!s.includes('FIX20_DRAGON_FACE_OVERLAY')){
  const call='drawEnemyBodyAndHpFix15(ctx, m, x, y + bob - sz * 0.08, sz, s.tick);';
  if(s.includes(call)){
    s=s.replace(call,call+'\n    // FIX20_DRAGON_FACE_OVERLAY\n    if ((m.family || "") === "dragon") drawDragonFaceFix20(ctx, x, y + bob - sz * 0.08, sz);');
    console.log('Inserted dragon face overlay.');changed=true;
  }else console.log('Enemy body call not found for dragon overlay.');
}else console.log('Dragon overlay already exists.');

// 4) Draw facing arrow on remote players.
if(!s.includes('FIX20_REMOTE_FACING_ARROW')){
  const remoteLine='drawSprite12(ctx, x, y, 3, op.dir ?? DIR.DOWN, op.animFrame ?? 0, classPalette(op.class || "warrior"));';
  if(s.includes(remoteLine)){
    s=s.replace(remoteLine,remoteLine+'\n    // FIX20_REMOTE_FACING_ARROW\n    drawFacingArrowFix20(ctx, x, y - TILE * 0.55, op.dir ?? DIR.DOWN, "#60a5fa");');
    console.log('Inserted remote player facing arrows.');changed=true;
  }else console.log('Remote player drawSprite12 anchor not found.');
}else console.log('Remote facing arrows already exist.');

// 5) Dungeon re-entry: override local generated dungeon with server dungeon map/entry before entering.
if(!s.includes('FIX20_USE_SERVER_DUNGEON_ON_ENTER')){
  const anchor='s.mode = "dungeon";';
  const insert=`if (s.serverWorld?.dungeonMap) {
    // FIX20_USE_SERVER_DUNGEON_ON_ENTER
    s.dungeon = s.dungeon || {};
    s.dungeon.map = s.serverWorld.dungeonMap;
    s.dungeon.entry = s.serverWorld.dungeonEntry || s.dungeon.entry || { x: 2, y: 2 };
    s.dungeon.exit = s.serverWorld.dungeonExit || s.dungeon.exit || { x: COLS - 3, y: ROWS - 3 };
    if (Array.isArray(s.serverWorld.dungeonChests)) {
      s.dungeon.chests = s.serverWorld.dungeonChests.map((ch) => ({ id: ch.id, x: ch.x, y: ch.y, opened: !!ch.opened, reward: ch.reward }));
    }
  }

  s.mode = "dungeon";`;
  if(s.includes(anchor)){s=s.replace(anchor,insert);console.log('Patched enterDungeon to use server dungeon map/entry.');changed=true;}
  else console.log('s.mode = dungeon anchor not found.');
}else console.log('Server dungeon enter patch already exists.');

// 6) Chest messages: replace generic CHEST! with OPEN, reward handler displays actual reward.
s=s.replace(/spawnFloatingText\(st, ch\.x, ch\.y - 24, "CHEST!", "#ffd700"\);/g,'spawnFloatingText(st, ch.x, ch.y - 24, "OPEN", "#ffd700");');
s=s.replace(/spawnFloatingText\(st, ch\.x, ch\.y - 22, "CHEST!", "#ffd700"\);/g,'spawnFloatingText(st, ch.x, ch.y - 22, "OPEN", "#ffd700");');

// 7) Make chestReward show actual reward text if current handler does not.
if(!s.includes('FIX20_CHEST_REWARD_TEXT')){
  // Insert after chestReward condition start if found.
  const re=/if \(msg\.type === "chestReward" && st\) \{/;
  if(re.test(s)){
    s=s.replace(re,'if (msg.type === "chestReward" && st) {\n        // FIX20_CHEST_REWARD_TEXT\n        if (msg.reward?.kind === "gold") spawnFloatingText(st, st.player.x, st.player.y - 65, "+" + (msg.reward.gold || 0) + "G", "#ffd700");\n        if (msg.reward?.kind === "item") { const itemNameFix20 = ITEM_TYPES[msg.reward.itemIndex || 0]?.name || "ITEM"; spawnFloatingText(st, st.player.x, st.player.y - 65, itemNameFix20 + " GET", "#4ade80"); }');
    console.log('Inserted chest reward text.');changed=true;
  }else console.log('chestReward handler anchor not found.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'fix20 applied.':'No changes made or all changes already present.');
console.log('Saved App.jsx:',appPath);
console.log('Done.');
