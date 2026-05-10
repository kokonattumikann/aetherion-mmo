// fix52_drop_pick_cleanup_select.cjs
// Cleans up item drop/pick issues after fix48-51:
// - Removes duplicate old pickup receive/update handlers that caused 3x/4x pickup.
// - Disables automatic pickup-on-touch; pickup is manual via F or 拾う/F button.
// - Removes the overlapping vertical PICK/F and DROP/Q button block.
// - Q now drops the selected/hovered inventory slot, not always slot 0.
// - Adds hover/pointer selection to inventory buttons.
// - Strengthens duplicate-drop and duplicate-pick guards.
// Does not touch projectile/moya code.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) { console.error('App.jsx not found:', appPath); process.exit(1); }
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${appPath}.bak_fix52_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);
let changed=false;

function removeBlockByMarker(src, marker, endMarkers){
  let did=false;
  while(src.includes(marker)){
    const mi=src.indexOf(marker);
    let start=src.lastIndexOf('\n',mi); if(start<0) start=0;
    const candidates=[];
    for(const em of endMarkers){ const x=src.indexOf(em,mi+marker.length); if(x>mi) candidates.push(x); }
    let end=candidates.length?Math.min(...candidates):-1;
    if(end<0){ const blank=src.indexOf('\n\n',mi+marker.length); end=(blank>mi&&blank<mi+3500)?blank:Math.min(src.length,mi+3500); }
    src=src.slice(0,start)+'\n'+src.slice(end);
    did=true;
  }
  return {src,did};
}

// 1) Remove duplicate old drop receive handlers; add one clean handler later.
for(const marker of ['FIX48_DROP_RECEIVE_HANDLERS','FIX49_DROP_RECEIVE_HANDLERS','FIX50_DROP_RECEIVE_HANDLERS']){
  const r=removeBlockByMarker(s, marker, ['\n      if (msg.type === "chat"','\n      // FIX','\n      if (msg.type ===']);
  if(r.did){s=r.src; changed=true; console.log('Removed duplicate receive block:', marker);}
}

// 2) Remove automatic pickup loops. Pickup should be explicit with F / button.
for(const marker of ['FIX48_PICKUP_DROPPED_ITEMS_UPDATE','FIX49_PICKUP_DROPPED_ITEMS_UPDATE']){
  const r=removeBlockByMarker(s, marker, ['\n    // chests','\n// chests','\n    //','\n  //']);
  if(r.did){s=r.src; changed=true; console.log('Removed auto-pickup update block:', marker);}
}

// 3) Remove overlapping vertical PICK/F + DROP/Q buttons. Keep the centered 拾う/F button.
let r=removeBlockByMarker(s,'FIX50_DROP_PICK_BUTTONS',['\n{/* MOBILE_CHAT_COLLAPSE_FIX26 */}','\n{/* FIX51_MOBILE_PICK_ITEM_BUTTON */}','\n{/* MOBILE_STATUS_HUD */}']);
if(r.did){s=r.src; changed=true; console.log('Removed overlapping FIX50 vertical PICK/DROP buttons.');}

// 4) Add clean selected-slot and pickup helpers.
if(!s.includes('function dropSelectedInventoryItemFix52(')){
const helpers=`
function dropSelectedInventoryItemFix52() {
  const st = stateRef.current;
  if (!st || !st.inventory || st.inventory.length === 0) return;
  const idx = Math.max(0, Math.min(st.inventory.length - 1, Number(window.__selectedInvIndexFix52 ?? 0)));
  if (typeof dropInventoryIndexFix50 === "function") dropInventoryIndexFix50(idx);
  else if (typeof dropInventoryItemFix49 === "function") dropInventoryItemFix49(idx);
  else if (typeof dropInventoryItemFix48 === "function") dropInventoryItemFix48(idx);
}

function addDropItemToInventoryFix52(st, item) {
  if (!st || !item) return;
  const key = String(item.name || "") + ":" + String(item.type || "item") + ":" + String(item.atk || 0);
  if (window.__lastPickupItemFix52 && window.__lastPickupItemFix52.key === key && Date.now() - window.__lastPickupItemFix52.t < 500) return;
  window.__lastPickupItemFix52 = { key, t: Date.now() };
  if (typeof addDropItemToInventoryFix50 === "function") { addDropItemToInventoryFix50(st, item); return; }
  if (typeof addItemFromDropFix49 === "function") { addItemFromDropFix49(st, item); return; }
  const ex = st.inventory.find((i) => i.name === item.name && i.type === item.type);
  if (ex) ex.qty = (ex.qty || 1) + (item.qty || 1);
  else st.inventory.push({ ...item, qty: item.qty || 1 });
}

function nearestDroppedItemFix52(st) {
  if (!st || !st.droppedItems) return null;
  const p = st.player; let best = null; let bd = Infinity;
  st.droppedItems.forEach((d) => {
    if (!d || d._pickedFix52) return;
    if ((d.mode || st.mode || "field") !== (st.mode || "field")) return;
    const dd = dist(p.x, p.y, d.x, d.y);
    if (dd < bd) { bd = dd; best = d; }
  });
  return bd < TILE * 1.6 ? best : null;
}

function pickupNearestDropFix52() {
  const st = stateRef.current;
  const d = nearestDroppedItemFix52(st);
  if (!st || !d) return;
  const now = Date.now();
  if (window.__lastPickFix52 && window.__lastPickFix52.id === String(d.id) && now - window.__lastPickFix52.t < 900) return;
  window.__lastPickFix52 = { id: String(d.id), t: now };
  d._pickedFix52 = true;
  if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && !String(d.id).startsWith("local_")) {
    wsRef.current.send(JSON.stringify({ type: "pickupDrop", id: d.id }));
  } else {
    addDropItemToInventoryFix52(st, d.item);
    st.droppedItems = (st.droppedItems || []).filter((x) => x !== d);
    spawnFloatingText(st, st.player.x, st.player.y - 45, (d.item?.icon || "") + " GET", "#4ade80");
  }
}
`;
let idx=s.indexOf('function useItem(idx)');
if(idx>=0){s=s.slice(0,idx)+helpers+'\n'+s.slice(idx); changed=true; console.log('Inserted fix52 selected drop/pick helpers.');}
else console.log('useItem anchor not found for fix52 helpers.');
}

// 5) Insert one clean receive handler.
if(!s.includes('FIX52_DROP_RECEIVE_HANDLERS')){
const receive=`
      // FIX52_DROP_RECEIVE_HANDLERS
      if (msg.type === "dropSpawn" && msg.drop && st) {
        if ((msg.drop.mode || "field") === (st.mode || "field")) {
          st.droppedItems = st.droppedItems || [];
          st.droppedItems = st.droppedItems.filter((d) => !(d.clientDropId && msg.drop.clientDropId && d.clientDropId === msg.drop.clientDropId));
          if (!st.droppedItems.find((d) => String(d.id) === String(msg.drop.id))) st.droppedItems.push(msg.drop);
        }
      }
      if (msg.type === "dropRemove" && msg.dropId && st) {
        st.droppedItems = (st.droppedItems || []).filter((d) => String(d.id) !== String(msg.dropId));
      }
      if (msg.type === "dropPickup" && msg.item && st) {
        const dropIdFix52 = String(msg.dropId || "");
        if (!window.__pickedDropIdsFix52) window.__pickedDropIdsFix52 = {};
        if (!dropIdFix52 || !window.__pickedDropIdsFix52[dropIdFix52]) {
          if (dropIdFix52) window.__pickedDropIdsFix52[dropIdFix52] = Date.now();
          addDropItemToInventoryFix52(st, msg.item);
          spawnFloatingText(st, st.player.x, st.player.y - 45, (msg.item.icon || "") + " GET", "#4ade80");
        }
      }
`;
let idx=s.indexOf('      if (msg.type === "chat" && st) {');
if(idx>=0){s=s.slice(0,idx)+receive+s.slice(idx); changed=true; console.log('Inserted single clean fix52 drop receive handler.');}
else console.log('chat handler anchor not found for fix52 receive.');
}

// 6) Change key handlers to Q selected drop + F pickup, replacing fix50 calls.
s=s.replace(/dropFirstInventoryItemFix50\(\);/g, ()=>{changed=true; return 'dropSelectedInventoryItemFix52();';});
s=s.replace(/pickupNearestDropFix50\(\);/g, ()=>{changed=true; return 'pickupNearestDropFix52();';});

// 7) Mark hovered/touched inventory item as selected. Add before title={it.name}> anchors.
if(!s.includes('FIX52_SELECT_INVENTORY_SLOT')){
const props=`onMouseEnter={() => { window.__selectedInvIndexFix52 = i; }}
          onPointerEnter={() => { window.__selectedInvIndexFix52 = i; }}
          onFocus={() => { window.__selectedInvIndexFix52 = i; }}
          // FIX52_SELECT_INVENTORY_SLOT
          `;
const before=s;
s=s.replace(/title=\{it\.name\}>/g, props+'title={it.name}>');
if(s!==before){changed=true; console.log('Patched inventory buttons to select slot on hover/pointer.');}
else console.log('title={it.name}> anchor not found for slot selection.');
}

// 8) Strengthen duplicate drop guard windows.
s=s.replace(/now-window\.__lastDropFix49\.t<\d+/g, ()=>{changed=true; return 'now-window.__lastDropFix49.t<3500';});
s=s.replace(/now-window\.__lastDropFix50\.t<\d+/g, ()=>{changed=true; return 'now-window.__lastDropFix50.t<1500';});

// 9) Update labels if old labels remain.
s=s.replace(/DROP\/D/g, ()=>{changed=true; return 'DROP/Q';});

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'fix52 applied.':'No changes made or already applied.');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
