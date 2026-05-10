// fix53_drop_pick_dedupe_select_pc.cjs
// Fixes drop/pick regression after fix48-52:
// - Removes ALL old dropSpawn/dropRemove/dropPickup websocket handlers and installs one clean handler.
// - Removes ALL duplicated droppedItems state-apply blocks and installs one clean state apply block.
// - Adds a new pickupNearestDropFix53() with strict pending/picked guards.
// - Makes PC inventory buttons selectable on hover/pointer, while keeping click-to-use working.
// - Q continues to drop the selected inventory slot; F / 拾う button picks only once.
// Does not touch projectile/moya logic.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) { console.error('App.jsx not found:', appPath); process.exit(1); }
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${appPath}.bak_fix53_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);
let changed=false;

function findBlockEnd(src, openBraceIdx){
  let depth=0, inStr=null, esc=false, line=false, block=false;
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
      if(depth===0){
        let end=i+1;
        while(end<src.length && /\s/.test(src[end])) end++;
        return end;
      }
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

// 1) Remove all old websocket handlers for drop events.
for(const [needle,label] of [
  ['msg.type === "dropSpawn"','dropSpawn'],
  ['msg.type === "dropRemove"','dropRemove'],
  ['msg.type === "dropPickup"','dropPickup'],
]){
  const r=removeIfBlocksContaining(s, needle, label);
  s=r.src; if(r.count) changed=true;
}

// 2) Remove all state apply blocks for droppedItems.
let r=removeIfBlocksContaining(s, 'Array.isArray(msg.droppedItems)', 'droppedItems state apply');
s=r.src; if(r.count) changed=true;

// 3) Install one clean state apply block after st.serverWorld assignment.
if(!s.includes('FIX53_APPLY_DROPPED_ITEMS_STATE')){
  const anchor='st.serverWorld = { ...(st.serverWorld || {}), ...msg };';
  const insert=`st.serverWorld = { ...(st.serverWorld || {}), ...msg };
  // FIX53_APPLY_DROPPED_ITEMS_STATE
  if (Array.isArray(msg.droppedItems)) {
    const pending = (st.droppedItems || []).filter((d) => String(d.id).startsWith('local_') && !d._pickedFix53);
    const serverDrops = msg.droppedItems.filter((d) => (d.mode || "field") === (st.mode || "field"));
    st.droppedItems = [
      ...serverDrops,
      ...pending.filter((ld) => !serverDrops.find((sd) => sd.clientDropId && sd.clientDropId === ld.clientDropId)),
    ];
  }`;
  if(s.includes(anchor)){ s=s.replace(anchor, insert); changed=true; console.log('Inserted single clean droppedItems state apply.'); }
  else console.log('Could not find serverWorld assignment anchor.');
}

// 4) Add fix53 helpers.
if(!s.includes('function pickupNearestDropFix53(')){
const helpers=`
function addDropItemToInventoryFix53(st, item, dropId = "") {
  if (!st || !item) return;
  if (!window.__pickedDropIdsFix53) window.__pickedDropIdsFix53 = {};
  if (dropId && window.__pickedDropIdsFix53[dropId]) return;
  if (dropId) window.__pickedDropIdsFix53[dropId] = Date.now();
  if (typeof addInventoryItemFix22 === "function") { addInventoryItemFix22(st, item, item.qty || 1); return; }
  const ex = st.inventory.find((i) => i.name === item.name && i.type === item.type && (i.atk || 0) === (item.atk || 0));
  if (ex && item.type !== "weapon") ex.qty = (ex.qty || 1) + (item.qty || 1);
  else st.inventory.push({ ...item, qty: item.qty || 1 });
}
function nearestDroppedItemFix53(st) {
  if (!st || !st.droppedItems) return null;
  const p = st.player;
  let best = null;
  let bd = Infinity;
  st.droppedItems.forEach((d) => {
    if (!d || d._pickedFix53 || d._picking || d.taken) return;
    if ((d.mode || st.mode || "field") !== (st.mode || "field")) return;
    const dd = dist(p.x, p.y, d.x, d.y);
    if (dd < bd) { bd = dd; best = d; }
  });
  return bd < TILE * 1.6 ? best : null;
}
function pickupNearestDropFix53() {
  const st = stateRef.current;
  const d = nearestDroppedItemFix53(st);
  if (!st || !d) return;
  const now = Date.now();
  const id = String(d.id || "");
  if (!window.__pickPendingFix53) window.__pickPendingFix53 = {};
  if (id && window.__pickPendingFix53[id] && now - window.__pickPendingFix53[id] < 2500) return;
  if (id) window.__pickPendingFix53[id] = now;
  d._picking = true;
  d._pickedFix53 = true;
  if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && !id.startsWith("local_")) {
    wsRef.current.send(JSON.stringify({ type: "pickupDrop", id: d.id }));
  } else {
    addDropItemToInventoryFix53(st, d.item, id);
    st.droppedItems = (st.droppedItems || []).filter((x) => x !== d && String(x.id) !== id);
    spawnFloatingText(st, st.player.x, st.player.y - 45, (d.item?.icon || "") + " GET", "#4ade80");
  }
}
`;
let idx=s.indexOf('function useItem(idx)');
if(idx>=0){ s=s.slice(0,idx)+helpers+'\n'+s.slice(idx); changed=true; console.log('Inserted fix53 pickup helpers.'); }
else console.log('useItem anchor not found for fix53 helpers.');
}

// 5) Install one clean websocket receive handler before chat handler.
if(!s.includes('FIX53_DROP_RECEIVE_HANDLERS')){
const receive=`
      // FIX53_DROP_RECEIVE_HANDLERS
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
        addDropItemToInventoryFix53(st, msg.item, rid);
        st.droppedItems = (st.droppedItems || []).filter((d) => String(d.id) !== rid);
        spawnFloatingText(st, st.player.x, st.player.y - 45, (msg.item.icon || "") + " GET", "#4ade80");
      }
`;
const idx=s.indexOf('      if (msg.type === "chat" && st) {');
if(idx>=0){ s=s.slice(0,idx)+receive+s.slice(idx); changed=true; console.log('Inserted single clean fix53 drop receive handler.'); }
else console.log('chat handler anchor not found.');
}

// 6) Redirect all pickup calls to fix53.
s=s.replace(/pickupNearestDropFix5[02]\(\);/g, ()=>{changed=true; return 'pickupNearestDropFix53();';});
s=s.replace(/pickupNearestDropFix50\(\)/g, ()=>{changed=true; return 'pickupNearestDropFix53()';});
s=s.replace(/pickupNearestDropFix52\(\)/g, ()=>{changed=true; return 'pickupNearestDropFix53()';});

// 7) PC panel inventory selection while preserving click-to-use.
if(!s.includes('FIX53_PC_INVENTORY_SELECT')){
  const old='<button key={i} onClick={() => useItem(i)} style={{ width: 48,';
  const neu='<button key={i} onMouseEnter={() => { window.__selectedInvIndexFix52 = i; }} onPointerEnter={() => { window.__selectedInvIndexFix52 = i; }} onFocus={() => { window.__selectedInvIndexFix52 = i; }} onClick={() => { window.__selectedInvIndexFix52 = i; useItem(i); }} // FIX53_PC_INVENTORY_SELECT\n                  style={{ width: 48,';
  if(s.includes(old)){ s=s.replace(old,neu); changed=true; console.log('Patched PC inventory buttons: select on hover, click still uses item.'); }
  else console.log('PC inventory button exact anchor not found.');
}

// 8) Drop selected slot on Q should remain. Ensure old D label not present.
s=s.replace(/DROP\/D/g, ()=>{changed=true; return 'DROP/Q';});

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'fix53 applied.':'No changes made or already applied.');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
