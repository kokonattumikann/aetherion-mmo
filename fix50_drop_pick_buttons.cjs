// fix50_drop_pick_buttons.cjs
// Reliable fallback for item transfer:
// - Adds explicit DROP and PICK buttons on-screen.
// - Adds keyboard shortcuts: D = drop first inventory item, F = pick nearest dropped item.
// - Keeps existing drag/right-click/long-press if present, but increases duplicate-drop guard.
// - Ensures server droppedItems store/handlers exist.
// Does not touch projectile/moya code.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}

// ================= server.cjs =================
if(fs.existsSync(serverPath)){
  backup(serverPath,'fix50');
  let sv=fs.readFileSync(serverPath,'utf8');
  let serverChanged=false;
  if(!sv.includes('const droppedItems=[];')){
    const anchor="const dungeonChests=spawnChests('dc_',8,DUNGEON.map,'dungeon');";
    if(sv.includes(anchor)){ sv=sv.replace(anchor, anchor+'\nconst droppedItems=[];'); serverChanged=true; console.log('server: added droppedItems store.'); }
  }
  if(!sv.includes('droppedItems:droppedItems.filter')){
    const re=/function world\(\)\{return\{fieldMonsters,dungeonMap:DUNGEON\.map,dungeonEntry:\{x:DUNGEON\.entry\.cx,y:DUNGEON\.entry\.cy\},dungeonExit:\{x:DUNGEON\.exit\.cx,y:DUNGEON\.exit\.cy\},dungeonMonsters,fieldChests,dungeonChests\}\}/;
    const repl="function world(){return{fieldMonsters,dungeonMap:DUNGEON.map,dungeonEntry:{x:DUNGEON.entry.cx,y:DUNGEON.entry.cy},dungeonExit:{x:DUNGEON.exit.cx,y:DUNGEON.exit.cy},dungeonMonsters,fieldChests,dungeonChests,droppedItems:droppedItems.filter(d=>!d.taken)}}";
    if(re.test(sv)){ sv=sv.replace(re,repl); serverChanged=true; console.log('server: added droppedItems to world().'); }
  }
  if(!sv.includes('FIX50_DROP_PICKUP_HANDLERS') && !sv.includes('FIX49_DROP_PICKUP_HANDLERS') && !sv.includes('FIX48_DROP_PICKUP_HANDLERS')){
    const chatBlock="if(msg.type==='chat'){broadcast({type:'chat',from:String(msg.from||'Player').slice(0,16),text:String(msg.text||'').slice(0,120)},ws);return}";
    const handlers=`if(msg.type==='dropItem'){
      // FIX50_DROP_PICKUP_HANDLERS
      const p=players.get(id); if(!p) return;
      const it=msg.item||{};
      const safe={name:String(it.name||'Item').slice(0,30),icon:String(it.icon||'❔').slice(0,4),type:String(it.type||'item').slice(0,16),qty:Math.max(1,Math.min(99,Math.round(Number(it.qty)||1))),atk:Math.round(Number(it.atk)||0),rarity:String(it.rarity||'common').slice(0,16),classReq:it.classReq?String(it.classReq).slice(0,16):undefined,itemIndex:Number.isFinite(Number(it.itemIndex))?Number(it.itemIndex):undefined,weaponIndex:Number.isFinite(Number(it.weaponIndex))?Number(it.weaponIndex):undefined};
      const drop={id:'drop_'+Date.now()+'_'+Math.floor(Math.random()*99999),clientDropId:msg.clientDropId?String(msg.clientDropId):'',ownerId:id,mode:p.mode||'field',x:nnum(msg.x,p.x),y:nnum(msg.y,p.y),item:safe,taken:false,pickableAt:Date.now()+500,createdAt:Date.now()};
      droppedItems.push(drop); broadcast({type:'dropSpawn',drop},null); return;
    }
    if(msg.type==='pickupDrop'){
      const p=players.get(id); if(!p) return;
      const d=droppedItems.find(x=>String(x.id)===String(msg.id)&&!x.taken); if(!d) return;
      if((d.mode||'field')!==(p.mode||'field')) return;
      if(Date.now() < (d.pickableAt||0)) return;
      if(dist(p.x,p.y,d.x,d.y)>TILE*1.6) return;
      d.taken=true; send(ws,{type:'dropPickup',dropId:d.id,item:d.item}); broadcast({type:'dropRemove',dropId:d.id},null); return;
    }
    `+chatBlock;
    if(sv.includes(chatBlock)){ sv=sv.replace(chatBlock,handlers); serverChanged=true; console.log('server: inserted drop/pickup handlers.'); }
  }
  fs.writeFileSync(serverPath,sv,'utf8');
  console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');
} else console.log('server.cjs not found; skipped server patch.');

// ================= App.jsx =================
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:', appPath); process.exit(1); }
backup(appPath,'fix50');
let s=decode(fs.readFileSync(appPath,'utf8'));
let appChanged=false;

// Increase fix49 duplicate guard if present.
s=s.replace(/now-window\.__lastDropFix49\.t<850/g, ()=>{appChanged=true; console.log('app: increased fix49 duplicate-drop guard.'); return 'now-window.__lastDropFix49.t<2500';});

// Helpers for explicit buttons/keys.
if(!s.includes('function dropFirstInventoryItemFix50(')){
const helper=`
function dropOffsetFix50(p) {
  if (p.dir === DIR.UP) return { dx: 0, dy: -TILE * 0.9 };
  if (p.dir === DIR.DOWN) return { dx: 0, dy: TILE * 0.9 };
  if (p.dir === DIR.LEFT) return { dx: -TILE * 0.9, dy: 0 };
  return { dx: TILE * 0.9, dy: 0 };
}
function payloadForDropFix50(item) {
  return { name:item.name, icon:item.icon, type:item.type||"item", qty:1, atk:item.atk||0, rarity:item.rarity||"common", classReq:item.classReq, itemIndex:typeof item.itemIndex==="number"?item.itemIndex:undefined, weaponIndex:typeof item.weaponIndex==="number"?item.weaponIndex:undefined };
}
function addDropItemToInventoryFix50(st,item){
  if(!st||!item)return;
  if(typeof addInventoryItemFix22==="function"){ addInventoryItemFix22(st,item,item.qty||1); return; }
  const ex=st.inventory.find(i=>i.name===item.name && i.type===item.type);
  if(ex) ex.qty=(ex.qty||1)+(item.qty||1); else st.inventory.push({...item,qty:item.qty||1});
}
function dropInventoryIndexFix50(idx){
  const st=stateRef.current; if(!st||!st.inventory||!st.inventory[idx]) return;
  const now=Date.now();
  if(window.__lastDropFix50 && window.__lastDropFix50.idx===idx && now-window.__lastDropFix50.t<700) return;
  window.__lastDropFix50={idx,t:now};
  const item=st.inventory[idx]; const payload=payloadForDropFix50(item);
  if((item.qty||1)>1 && item.type!=="weapon") item.qty-=1; else st.inventory.splice(idx,1);
  const p=st.player; const off=dropOffsetFix50(p); const x=p.x+off.dx, y=p.y+off.dy;
  const clientDropId='cd50_'+now+'_'+Math.floor(Math.random()*99999);
  st.droppedItems=st.droppedItems||[];
  st.droppedItems.push({id:'local_'+clientDropId,clientDropId,mode:st.mode||'field',x,y,item:payload,taken:false,pickableAt:now+500});
  if(wsRef.current&&wsRef.current.readyState===WebSocket.OPEN) wsRef.current.send(JSON.stringify({type:"dropItem",clientDropId,x,y,mode:st.mode||"field",item:payload}));
  spawnFloatingText(st,p.x,p.y-38,"DROP "+(payload.icon||""),"#fbbf24");
}
function dropFirstInventoryItemFix50(){ dropInventoryIndexFix50(0); }
function nearestDroppedItemFix50(st){
  if(!st||!st.droppedItems)return null; const p=st.player; let best=null, bd=Infinity;
  st.droppedItems.forEach(d=>{ if(!d||d._picking)return; if((d.mode||st.mode||"field")!==(st.mode||"field"))return; const dd=dist(p.x,p.y,d.x,d.y); if(dd<bd){bd=dd; best=d;} });
  return bd<TILE*1.6?best:null;
}
function pickupNearestDropFix50(){
  const st=stateRef.current; const d=nearestDroppedItemFix50(st); if(!st||!d)return;
  d._picking=true;
  if(wsRef.current&&wsRef.current.readyState===WebSocket.OPEN&&!String(d.id).startsWith('local_')) wsRef.current.send(JSON.stringify({type:"pickupDrop",id:d.id}));
  else { addDropItemToInventoryFix50(st,d.item); st.droppedItems=(st.droppedItems||[]).filter(x=>x!==d); spawnFloatingText(st,st.player.x,st.player.y-45,(d.item?.icon||"")+" GET","#4ade80"); }
}
`;
let idx=s.indexOf('function useItem(idx)');
if(idx>=0){ s=s.slice(0,idx)+helper+'\n'+s.slice(idx); appChanged=true; console.log('app: inserted fix50 drop/pick helpers.'); }
}

// State apply for dropped items.
if(!s.includes('FIX50_APPLY_DROPPED_ITEMS_STATE')){
 const anchor='st.serverWorld = { ...(st.serverWorld || {}), ...msg };';
 const insert=`st.serverWorld = { ...(st.serverWorld || {}), ...msg };
  // FIX50_APPLY_DROPPED_ITEMS_STATE
  if (Array.isArray(msg.droppedItems)) {
    const pending=(st.droppedItems||[]).filter(d=>String(d.id).startsWith('local_'));
    const serverDrops=msg.droppedItems.filter(d=>(d.mode||"field")===(st.mode||"field"));
    st.droppedItems=[...serverDrops,...pending.filter(ld=>!serverDrops.find(sd=>sd.clientDropId&&sd.clientDropId===ld.clientDropId))];
  }`;
 if(s.includes(anchor)){ s=s.replace(anchor,insert); appChanged=true; console.log('app: inserted droppedItems state apply.'); }
}

// Receive handlers.
if(!s.includes('FIX50_DROP_RECEIVE_HANDLERS')){
const receive=`
      // FIX50_DROP_RECEIVE_HANDLERS
      if (msg.type === "dropSpawn" && msg.drop && st) {
        if ((msg.drop.mode || "field") === (st.mode || "field")) {
          st.droppedItems = st.droppedItems || [];
          st.droppedItems = st.droppedItems.filter(d=>!(d.clientDropId && msg.drop.clientDropId && d.clientDropId===msg.drop.clientDropId));
          if (!st.droppedItems.find(d=>String(d.id)===String(msg.drop.id))) st.droppedItems.push(msg.drop);
        }
      }
      if (msg.type === "dropRemove" && msg.dropId && st) st.droppedItems=(st.droppedItems||[]).filter(d=>String(d.id)!==String(msg.dropId));
      if (msg.type === "dropPickup" && msg.item && st) { addDropItemToInventoryFix50(st,msg.item); spawnFloatingText(st,st.player.x,st.player.y-45,(msg.item.icon||"")+" GET","#4ade80"); }
`;
let idx=s.indexOf('      if (msg.type === "chat" && st) {');
if(idx>=0){ s=s.slice(0,idx)+receive+s.slice(idx); appChanged=true; console.log('app: inserted drop receive handlers.'); }
}

// Render dropped items if not present.
if(!s.includes('FIX50_RENDER_DROPPED_ITEMS')){
 let idx=s.indexOf('s.chests.forEach((ch) => {', s.indexOf('function render(ctx)'));
 if(idx>=0){
  let insertAt=s.lastIndexOf('\n',idx); const prevStart=s.lastIndexOf('\n',insertAt-1); if(s.slice(prevStart+1,insertAt).trim()==='// chests') insertAt=prevStart;
  const render=`
  // FIX50_RENDER_DROPPED_ITEMS
  (s.droppedItems || []).forEach((d)=>{
    if(!d||(d.mode||s.mode||"field")!==(s.mode||"field"))return;
    const x=d.x-cam.x,y=d.y-cam.y; if(x<-TILE||x>BASE_W+TILE||y<-TILE||y>BASE_H+TILE)return;
    ctx.save(); ctx.fillStyle="rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(x,y+10,14,6,0,0,Math.PI*2); ctx.fill();
    ctx.font="22px sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(d.item?.icon||"❔",x,y);
    if(dist(s.player.x,s.player.y,d.x,d.y)<TILE*1.6){ ctx.font="bold 10px sans-serif"; ctx.fillStyle="#fff"; ctx.strokeStyle="rgba(0,0,0,0.75)"; ctx.lineWidth=3; ctx.strokeText("ITEM!",x,y-20); ctx.fillText("ITEM!",x,y-20); }
    ctx.restore();
  });

`;
  s=s.slice(0,insertAt)+render+s.slice(insertAt); appChanged=true; console.log('app: inserted dropped item render.');
 }
}

// F key + D key listener in existing useEffect; insert after first useEffect(() => { if possible.
if(!s.includes('FIX50_KEY_DROP_PICK')){
 const marker='useEffect(() => {';
 const idx=s.indexOf(marker);
 if(idx>=0){
  const insertAt=idx+marker.length;
  const key=`
    // FIX50_KEY_DROP_PICK
    const keyDropPickFix50 = (e) => {
      const tag = (e.target?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.key === "f" || e.key === "F") { e.preventDefault(); pickupNearestDropFix50(); }
      if (e.key === "d" || e.key === "D") { e.preventDefault(); dropFirstInventoryItemFix50(); }
    };
    window.addEventListener("keydown", keyDropPickFix50);
`;
  s=s.slice(0,insertAt)+key+s.slice(insertAt);
  // Add cleanup before first return in same effect if pattern exists
  const returnIdx=s.indexOf('return () => {', insertAt);
  if(returnIdx>=0){ const cleanup='      window.removeEventListener("keydown", keyDropPickFix50);\n'; s=s.slice(0,returnIdx+'return () => {'.length)+"\n"+cleanup+s.slice(returnIdx+'return () => {'.length); }
  appChanged=true; console.log('app: inserted F/PICK and D/DROP keyboard shortcuts.');
 }
}

// Mobile/PC fixed buttons near HUD. Always available.
if(!s.includes('FIX50_DROP_PICK_BUTTONS')){
 const anchor='{/* MOBILE_CHAT_COLLAPSE_FIX26 */}';
 const ui=`
{/* FIX50_DROP_PICK_BUTTONS */}
{ui && (
  <div style={{ position: "fixed", right: 10, bottom: 238, zIndex: 10002, display: "flex", flexDirection: "column", gap: 6, pointerEvents: "auto" }}>
    <button onPointerDown={(e)=>{e.preventDefault(); pickupNearestDropFix50();}} style={{ padding: "7px 10px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.2)", background: "rgba(34,197,94,0.9)", color: "#fff", fontWeight: 900, fontSize: 12 }}>PICK/F</button>
    <button onPointerDown={(e)=>{e.preventDefault(); dropFirstInventoryItemFix50();}} style={{ padding: "7px 10px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.2)", background: "rgba(245,158,11,0.9)", color: "#fff", fontWeight: 900, fontSize: 12 }}>DROP/D</button>
  </div>
)}
`;
 const idx=s.indexOf(anchor);
 if(idx>=0){ s=s.slice(0,idx)+ui+'\n'+s.slice(idx); appChanged=true; console.log('app: inserted fixed PICK/DROP buttons.'); }
 else console.log('app: mobile chat anchor not found for buttons.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(appChanged?'App.jsx patched.':'App.jsx: no changes or already applied.');
console.log('Done.');
