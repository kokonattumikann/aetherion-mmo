// fix56_pick_final_override.cjs
// Fixes "cannot pick up" after fix55 by placing final override functions AFTER old helper declarations.
// Existing UI/key handlers may still call old function names; this overrides those names at the end of helper section.
// Also cleans duplicate client drop receive handlers and installs one deduped handler.
// Does not touch projectile/moya.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) { console.error('App.jsx not found:', appPath); process.exit(1); }
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${appPath}.bak_fix56_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);
let changed=false;

function findBlockEnd(src, openBraceIdx){
  let depth=0,inStr=null,esc=false,line=false,block=false;
  for(let i=openBraceIdx;i<src.length;i++){
    const ch=src[i], nx=src[i+1];
    if(line){ if(ch==='\n') line=false; continue; }
    if(block){ if(ch==='*'&&nx==='/'){block=false;i++;} continue; }
    if(inStr){ if(esc){esc=false;continue;} if(ch==='\\'){esc=true;continue;} if(ch===inStr){inStr=null;continue;} continue; }
    if(ch==='/'&&nx==='/'){line=true;i++;continue;}
    if(ch==='/'&&nx==='*'){block=true;i++;continue;}
    if(ch==='"'||ch==="'"||ch==='`'){inStr=ch;continue;}
    if(ch==='{') depth++;
    if(ch==='}'){
      depth--;
      if(depth===0){ let end=i+1; while(end<src.length&&/\s/.test(src[end])) end++; return end; }
    }
  }
  return -1;
}
function removeIfBlocksContaining(src, needle, label){
  let count=0;
  while(true){
    const idx=src.indexOf(needle);
    if(idx<0) break;
    const ifIdx=src.lastIndexOf('if', idx);
    const lineStart=src.lastIndexOf('\n', ifIdx);
    const brace=src.indexOf('{', idx);
    const end=findBlockEnd(src, brace);
    if(ifIdx<0||brace<0||end<0){ console.log('Could not remove block for', label); break; }
    src=src.slice(0, lineStart>=0?lineStart:ifIdx)+'\n'+src.slice(end);
    count++;
  }
  if(count) console.log(`Removed ${count} old ${label} block(s).`);
  return {src,count};
}

// Remove duplicated receive handlers; server state apply/render can remain.
for(const [needle,label] of [
  ['msg.type === "dropSpawn"','dropSpawn'],
  ['msg.type === "dropRemove"','dropRemove'],
  ['msg.type === "dropPickup"','dropPickup'],
]){
  const r=removeIfBlocksContaining(s, needle, label);
  s=r.src; if(r.count) changed=true;
}

// Add one receive handler.
if(!s.includes('FIX56_DROP_RECEIVE_HANDLER')){
const receive=`
      // FIX56_DROP_RECEIVE_HANDLER
      if (msg.type === "dropSpawn" && msg.drop && st) {
        if ((msg.drop.mode || "field") === (st.mode || "field")) {
          st.droppedItems = st.droppedItems || [];
          st.droppedItems = st.droppedItems.filter((d) => !(d.clientDropId && msg.drop.clientDropId && d.clientDropId === msg.drop.clientDropId));
          if (!st.droppedItems.find((d) => String(d.id) === String(msg.drop.id))) st.droppedItems.push(msg.drop);
        }
      }
      if (msg.type === "dropRemove" && msg.dropId && st) {
        const rid = String(msg.dropId);
        st.droppedItems = (st.droppedItems || []).filter((d) => String(d.id) !== rid);
      }
      if (msg.type === "dropPickup" && msg.item && st) {
        const rid = String(msg.dropId || "");
        addDropItemToInventoryFix56(st, msg.item, rid);
        st.droppedItems = (st.droppedItems || []).filter((d) => String(d.id) !== rid);
        spawnFloatingText(st, st.player.x, st.player.y - 45, (msg.item.icon || "") + " GET", "#4ade80");
      }
`;
const idx=s.indexOf('      if (msg.type === "chat" && st) {');
if(idx>=0){ s=s.slice(0,idx)+receive+s.slice(idx); changed=true; console.log('Inserted final fix56 drop receive handler.'); }
else console.log('chat handler anchor not found.');
}

// Insert final overrides late, immediately before render(ctx), so duplicate function names below cannot override them.
if(!s.includes('function pickupNearestDropFix56(')){
const helpers=`
// FIX56_FINAL_DROP_PICK_OVERRIDES
function addDropItemToInventoryFix56(st, item, dropId = "") {
  if (!st || !item) return;
  if (!window.__pickedDropIdsFix56) window.__pickedDropIdsFix56 = {};
  if (dropId && window.__pickedDropIdsFix56[dropId]) return;
  if (dropId) window.__pickedDropIdsFix56[dropId] = Date.now();
  if (typeof addInventoryItemFix22 === "function") { addInventoryItemFix22(st, item, item.qty || 1); return; }
  const ex = st.inventory.find((i) => i.name === item.name && i.type === item.type && (i.atk || 0) === (item.atk || 0));
  if (ex && item.type !== "weapon") ex.qty = (ex.qty || 1) + (item.qty || 1);
  else st.inventory.push({ ...item, qty: item.qty || 1 });
}
function dropOffsetFix56(p) {
  if (p.dir === DIR.UP) return { dx: 0, dy: -TILE * 0.9 };
  if (p.dir === DIR.DOWN) return { dx: 0, dy: TILE * 0.9 };
  if (p.dir === DIR.LEFT) return { dx: -TILE * 0.9, dy: 0 };
  return { dx: TILE * 0.9, dy: 0 };
}
function payloadForDropFix56(item) {
  return { name:item.name, icon:item.icon, type:item.type||"item", qty:1, atk:item.atk||0, rarity:item.rarity||"common", classReq:item.classReq, itemIndex:typeof item.itemIndex==="number"?item.itemIndex:undefined, weaponIndex:typeof item.weaponIndex==="number"?item.weaponIndex:undefined };
}
function dropInventoryIndexFix56(idx) {
  const st = stateRef.current; if (!st || !st.inventory || !st.inventory[idx]) return;
  const now = Date.now();
  if (window.__lastDropFix56 && window.__lastDropFix56.idx === idx && now - window.__lastDropFix56.t < 1000) return;
  window.__lastDropFix56 = { idx, t: now };
  const item = st.inventory[idx];
  if (item.type === "weapon" && st.player?.weapon?.name === item.name) {
    const atk = Number(st.player.weapon.atk || item.atk || 0);
    st.player.atk = Math.max(1, (st.player.atk || 1) - atk);
    st.player.weapon = null;
    spawnFloatingText(st, st.player.x, st.player.y - 52, "装備解除", "#fbbf24");
  }
  const payload = payloadForDropFix56(item);
  if ((item.qty || 1) > 1 && item.type !== "weapon") item.qty -= 1;
  else st.inventory.splice(idx, 1);
  const p = st.player, off = dropOffsetFix56(p), x = p.x + off.dx, y = p.y + off.dy;
  const clientDropId = 'cd56_' + now + '_' + Math.floor(Math.random()*99999);
  st.droppedItems = st.droppedItems || [];
  st.droppedItems.push({ id:'local_'+clientDropId, clientDropId, mode:st.mode||'field', x, y, item:payload, taken:false, pickableAt:now+300 });
  if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ type:"dropItem", clientDropId, x, y, mode:st.mode||"field", item:payload }));
  spawnFloatingText(st, p.x, p.y - 38, "DROP " + (payload.icon || ""), "#fbbf24");
}
function dropSelectedInventoryItemFix56() {
  const st = stateRef.current; if (!st || !st.inventory?.length) return;
  const idx = Math.max(0, Math.min(st.inventory.length - 1, Number(window.__selectedInvIndexFix52 ?? 0)));
  dropInventoryIndexFix56(idx);
}
function nearestDroppedItemFix56(st) {
  if (!st || !st.droppedItems) return null;
  const p = st.player; let best = null, bd = Infinity;
  st.droppedItems.forEach((d) => {
    if (!d || d._pickedFix56 || d._picking || d.taken) return;
    if ((d.mode || st.mode || "field") !== (st.mode || "field")) return;
    const dd = dist(p.x, p.y, d.x, d.y);
    if (dd < bd) { bd = dd; best = d; }
  });
  return bd < TILE * 1.6 ? best : null;
}
function pickupNearestDropFix56() {
  const st = stateRef.current; const d = nearestDroppedItemFix56(st); if (!st || !d) return;
  const id = String(d.id || ""); const now = Date.now();
  if (!window.__pickPendingFix56) window.__pickPendingFix56 = {};
  if (id && window.__pickPendingFix56[id] && now - window.__pickPendingFix56[id] < 2500) return;
  if (id) window.__pickPendingFix56[id] = now;
  d._picking = true; d._pickedFix56 = true;
  addDropItemToInventoryFix56(st, d.item, id);
  st.droppedItems = (st.droppedItems || []).filter((x) => x !== d && String(x.id) !== id);
  spawnFloatingText(st, st.player.x, st.player.y - 45, (d.item?.icon || "") + " GET", "#4ade80");
  if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && !id.startsWith('local_')) wsRef.current.send(JSON.stringify({ type:"pickupDrop", id:d.id }));
}
// Override all older names AFTER their definitions.
function dropInventoryItemFix48(idx){ dropInventoryIndexFix56(idx); }
function dropInventoryItemFix49(idx){ dropInventoryIndexFix56(idx); }
function dropInventoryIndexFix50(idx){ dropInventoryIndexFix56(idx); }
function dropSelectedInventoryItemFix52(){ dropSelectedInventoryItemFix56(); }
function dropFirstInventoryItemFix50(){ dropSelectedInventoryItemFix56(); }
function pickupNearestDropFix50(){ pickupNearestDropFix56(); }
function pickupNearestDropFix52(){ pickupNearestDropFix56(); }
function pickupNearestDropFix53(){ pickupNearestDropFix56(); }
function pickupNearestDropFix54(){ pickupNearestDropFix56(); }
`;
let idx=s.indexOf('function render(ctx)');
if(idx>=0){ s=s.slice(0,idx)+helpers+'\n'+s.slice(idx); changed=true; console.log('Inserted late final fix56 overrides before render().'); }
else { idx=s.indexOf('function update()'); if(idx>=0){ s=s.slice(0,idx)+helpers+'\n'+s.slice(idx); changed=true; console.log('Inserted final fix56 overrides before update() fallback.'); } }
}

// Redirect visible key/button calls to fix56 as extra safety.
s=s.replace(/dropSelectedInventoryItemFix5[245]\(\);/g, ()=>{changed=true; return 'dropSelectedInventoryItemFix56();';});
s=s.replace(/dropFirstInventoryItemFix50\(\);/g, ()=>{changed=true; return 'dropSelectedInventoryItemFix56();';});
s=s.replace(/pickupNearestDropFix5[02345]\(\);/g, ()=>{changed=true; return 'pickupNearestDropFix56();';});
s=s.replace(/pickupNearestDropFix5[02345]\(\)/g, ()=>{changed=true; return 'pickupNearestDropFix56()';});

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'fix56 applied.':'No changes made or already applied.');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
