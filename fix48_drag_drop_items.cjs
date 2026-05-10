// fix48_drag_drop_items.cjs
// Adds item/weapon dropping and pickup sync.
// Controls:
// - PC: drag an inventory icon from the HUD/panel onto the game area to drop 1 item.
// - PC fallback: right-click an inventory icon to drop 1 item.
// - Mobile fallback: long-press inventory icon for ~0.65s to drop 1 item.
// Does not touch moya/spawnWarning.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}

// ================= server.cjs =================
if(!fs.existsSync(serverPath)){ console.error('server.cjs not found:', serverPath); process.exit(1); }
backup(serverPath,'fix48');
let sv=fs.readFileSync(serverPath,'utf8');
let serverChanged=false;

if(!sv.includes('const droppedItems=[];')){
  const anchor="const dungeonChests=spawnChests('dc_',8,DUNGEON.map,'dungeon');";
  if(sv.includes(anchor)){ sv=sv.replace(anchor, anchor+'\nconst droppedItems=[];'); serverChanged=true; console.log('server: added droppedItems store.'); }
  else console.log('server: dungeonChests anchor not found.');
}

if(!sv.includes('droppedItems:droppedItems.filter')){
  const re=/function world\(\)\{return\{fieldMonsters,dungeonMap:DUNGEON\.map,dungeonEntry:\{x:DUNGEON\.entry\.cx,y:DUNGEON\.entry\.cy\},dungeonExit:\{x:DUNGEON\.exit\.cx,y:DUNGEON\.exit\.cy\},dungeonMonsters,fieldChests,dungeonChests\}\}/;
  const repl="function world(){return{fieldMonsters,dungeonMap:DUNGEON.map,dungeonEntry:{x:DUNGEON.entry.cx,y:DUNGEON.entry.cy},dungeonExit:{x:DUNGEON.exit.cx,y:DUNGEON.exit.cy},dungeonMonsters,fieldChests,dungeonChests,droppedItems:droppedItems.filter(d=>!d.taken)}}";
  if(re.test(sv)){ sv=sv.replace(re,repl); serverChanged=true; console.log('server: added droppedItems to world().'); }
  else console.log('server: world() pattern not found.');
}

if(!sv.includes('FIX48_DROP_PICKUP_HANDLERS')){
  const chatBlock="if(msg.type==='chat'){broadcast({type:'chat',from:String(msg.from||'Player').slice(0,16),text:String(msg.text||'').slice(0,120)},ws);return}";
  const handlers=`if(msg.type==='dropItem'){
      // FIX48_DROP_PICKUP_HANDLERS
      const p=players.get(id); if(!p) return;
      const it=msg.item||{};
      const safe={name:String(it.name||'Item').slice(0,30),icon:String(it.icon||'❔').slice(0,4),type:String(it.type||'item').slice(0,16),qty:Math.max(1,Math.min(99,Math.round(Number(it.qty)||1))),atk:Math.round(Number(it.atk)||0),rarity:String(it.rarity||'common').slice(0,16),classReq:it.classReq?String(it.classReq).slice(0,16):undefined,itemIndex:Number.isFinite(Number(it.itemIndex))?Number(it.itemIndex):undefined,weaponIndex:Number.isFinite(Number(it.weaponIndex))?Number(it.weaponIndex):undefined};
      const drop={id:'drop_'+Date.now()+'_'+Math.floor(Math.random()*99999),mode:p.mode||'field',x:nnum(msg.x,p.x),y:nnum(msg.y,p.y),item:safe,taken:false,createdAt:Date.now()};
      droppedItems.push(drop);
      broadcast({type:'dropSpawn',drop},null);
      return;
    }
    if(msg.type==='pickupDrop'){
      const p=players.get(id); if(!p) return;
      const d=droppedItems.find(x=>String(x.id)===String(msg.id)&&!x.taken);
      if(!d) return;
      if((d.mode||'field')!==(p.mode||'field')) return;
      if(dist(p.x,p.y,d.x,d.y)>TILE*1.3) return;
      d.taken=true;
      send(ws,{type:'dropPickup',dropId:d.id,item:d.item});
      broadcast({type:'dropRemove',dropId:d.id},null);
      return;
    }
    `+chatBlock;
  if(sv.includes(chatBlock)){ sv=sv.replace(chatBlock,handlers); serverChanged=true; console.log('server: inserted drop/pickup handlers.'); }
  else console.log('server: chat block anchor not found.');
}

fs.writeFileSync(serverPath,sv,'utf8');
console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');

// ================= App.jsx =================
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:', appPath); process.exit(1); }
backup(appPath,'fix48');
let s=decode(fs.readFileSync(appPath,'utf8'));
let appChanged=false;

// 1) Client helpers.
if(!s.includes('function dropInventoryItemFix48(')){
const helper=`
function itemPayloadFix48(item) {
  return {
    name: item.name,
    icon: item.icon,
    type: item.type || "item",
    qty: 1,
    atk: item.atk || 0,
    rarity: item.rarity || "common",
    classReq: item.classReq,
    itemIndex: typeof item.itemIndex === "number" ? item.itemIndex : undefined,
    weaponIndex: typeof item.weaponIndex === "number" ? item.weaponIndex : undefined,
  };
}

function addItemFromDropFix48(st, item) {
  if (!st || !item) return;
  if (typeof addInventoryItemFix22 === "function") {
    addInventoryItemFix22(st, item, item.qty || 1);
    return;
  }
  const ex = st.inventory.find((i) => i.name === item.name && i.type === item.type);
  if (ex) ex.qty = (ex.qty || 1) + (item.qty || 1);
  else st.inventory.push({ ...item, qty: item.qty || 1 });
}

function dropInventoryItemFix48(idx) {
  const st = stateRef.current;
  if (!st || !st.inventory || !st.inventory[idx]) return;
  const item = st.inventory[idx];
  const payload = itemPayloadFix48(item);
  if ((item.qty || 1) > 1 && item.type !== "weapon") item.qty -= 1;
  else st.inventory.splice(idx, 1);
  const p = st.player;
  const drop = { id: 'local_drop_' + Date.now(), mode: st.mode || 'field', x: p.x, y: p.y, item: payload, taken: false };
  st.droppedItems = st.droppedItems || [];
  if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
    st.droppedItems.push(drop);
  } else {
    wsRef.current.send(JSON.stringify({ type: "dropItem", x: p.x, y: p.y, mode: st.mode || "field", item: payload }));
  }
  spawnFloatingText(st, p.x, p.y - 38, "DROP " + (payload.icon || ""), "#fbbf24");
}
`;
let idx=s.indexOf('function useItem(idx)');
if(idx>=0){ s=s.slice(0,idx)+helper+'\n'+s.slice(idx); appChanged=true; console.log('app: inserted drop inventory helpers.'); }
else console.log('app: useItem anchor not found for drop helpers.');
}

// 2) Apply droppedItems from state snapshots.
if(!s.includes('FIX48_APPLY_DROPPED_ITEMS_STATE')){
  const anchor='st.serverWorld = { ...(st.serverWorld || {}), ...msg };';
  const insert=`st.serverWorld = { ...(st.serverWorld || {}), ...msg };
  // FIX48_APPLY_DROPPED_ITEMS_STATE
  if (Array.isArray(msg.droppedItems)) {
    st.droppedItems = msg.droppedItems.filter((d) => (d.mode || "field") === (st.mode || "field"));
  }`;
  if(s.includes(anchor)){ s=s.replace(anchor,insert); appChanged=true; console.log('app: added droppedItems state apply.'); }
  else console.log('app: applyServerWorld anchor not found.');
}

// 3) Receive drop events.
if(!s.includes('FIX48_DROP_RECEIVE_HANDLERS')){
const receive=`
      // FIX48_DROP_RECEIVE_HANDLERS
      if (msg.type === "dropSpawn" && msg.drop && st) {
        if ((msg.drop.mode || "field") === (st.mode || "field")) {
          st.droppedItems = st.droppedItems || [];
          if (!st.droppedItems.find((d) => String(d.id) === String(msg.drop.id))) st.droppedItems.push(msg.drop);
        }
      }
      if (msg.type === "dropRemove" && msg.dropId && st) {
        st.droppedItems = (st.droppedItems || []).filter((d) => String(d.id) !== String(msg.dropId));
      }
      if (msg.type === "dropPickup" && msg.item && st) {
        addItemFromDropFix48(st, msg.item);
        spawnFloatingText(st, st.player.x, st.player.y - 45, (msg.item.icon || "") + " GET", "#4ade80");
      }
`;
let idx=s.indexOf('      if (msg.type === "chat" && st) {');
if(idx>=0){ s=s.slice(0,idx)+receive+s.slice(idx); appChanged=true; console.log('app: inserted drop receive handlers.'); }
else console.log('app: chat handler anchor not found for drop receive.');
}

// 4) Pickup nearby dropped items in update loop.
if(!s.includes('FIX48_PICKUP_DROPPED_ITEMS_UPDATE')){
  const anchor='// chests';
  const code=`// FIX48_PICKUP_DROPPED_ITEMS_UPDATE
    (s.droppedItems || []).forEach((d) => {
      if (!d || d._picking) return;
      if ((d.mode || s.mode || "field") !== (s.mode || "field")) return;
      if (dist(p.x, p.y, d.x, d.y) < TILE * 0.65) {
        d._picking = true;
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && !String(d.id).startsWith('local_drop_')) {
          wsRef.current.send(JSON.stringify({ type: "pickupDrop", id: d.id }));
        } else {
          addItemFromDropFix48(s, d.item);
          s.droppedItems = (s.droppedItems || []).filter((x) => x !== d);
        }
      }
    });

    `;
  const idx=s.indexOf(anchor);
  if(idx>=0){ s=s.slice(0,idx)+code+s.slice(idx); appChanged=true; console.log('app: inserted dropped item pickup update.'); }
  else console.log('app: chests anchor not found for pickup update.');
}

// 5) Render dropped items before chests.
if(!s.includes('FIX48_RENDER_DROPPED_ITEMS')){
  const anchor='  // chests\n';
  const render=`  // FIX48_RENDER_DROPPED_ITEMS
  (s.droppedItems || []).forEach((d) => {
    if (!d || (d.mode || s.mode || "field") !== (s.mode || "field")) return;
    const x = d.x - cam.x;
    const y = d.y - cam.y;
    if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "22px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(d.item?.icon || "❔", x, y);
    if (dist(s.player.x, s.player.y, d.x, d.y) < TILE * 1.2) {
      ctx.font = "bold 10px sans-serif";
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "rgba(0,0,0,0.75)";
      ctx.lineWidth = 3;
      ctx.strokeText("ITEM!", x, y - 20);
      ctx.fillText("ITEM!", x, y - 20);
    }
    ctx.restore();
  });

`;
  if(s.includes(anchor)){ s=s.replace(anchor,render+anchor); appChanged=true; console.log('app: inserted dropped item render.'); }
  else console.log('app: chests render anchor not found.');
}

// 6) Make inventory buttons draggable/right-click/long-press drop. Convert immediate onPointerDown useItem to safer click.
let before=s;
s=s.replace(/onPointerDown=\{\(e\) => \{ e\.preventDefault\(\); useItem\(i\); \}\}/g,
`draggable={true}
          onDragStart={(e) => { window.__dragInvIndexFix48 = i; e.dataTransfer?.setData("text/plain", String(i)); }}
          onDragEnd={(e) => { if (window.__dragInvIndexFix48 === i) { dropInventoryItemFix48(i); } window.__dragInvIndexFix48 = null; }}
          onContextMenu={(e) => { e.preventDefault(); dropInventoryItemFix48(i); }}
          onPointerDown={(e) => { if (e.pointerType === "touch") { window.__dropHoldFix48 = setTimeout(() => { window.__dropDidFix48 = true; dropInventoryItemFix48(i); }, 650); } }}
          onPointerUp={(e) => { if (window.__dropHoldFix48) clearTimeout(window.__dropHoldFix48); }}
          onPointerCancel={(e) => { if (window.__dropHoldFix48) clearTimeout(window.__dropHoldFix48); }}
          onClick={(e) => { e.preventDefault(); if (window.__dropDidFix48) { window.__dropDidFix48 = false; return; } useItem(i); }}`);
if(s!==before){ appChanged=true; console.log('app: patched inventory buttons for drag/right-click/long-press drop.'); }
else console.log('app: inventory button onPointerDown pattern not found; drag UI not patched.');

fs.writeFileSync(appPath,s,'utf8');
console.log(appChanged?'App.jsx patched.':'App.jsx: no changes or already applied.');
console.log('Done.');
