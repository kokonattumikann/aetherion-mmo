// fix55_drop_pick_authoritative_cleanup.cjs
// Stabilizes current drop/pick without deleting working UI:
// - Server: installs an early authoritative dropItem/pickupDrop handler before older duplicate handlers.
//   Pickup is relaxed: if the drop id exists and is not taken, it succeeds.
// - Client: removes old dropSpawn/dropRemove/dropPickup receive blocks and installs one deduped handler.
// - Client: overrides older drop/pick helper names AFTER old helper definitions, so existing UI events call one final path.
// - Pickup adds exactly once and removes local/server drop immediately; server then removes it for everyone.
// - Q drops selected/hovered inventory item; click-to-use remains as-is.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const serverPath = 'C:/Users/kakik/aetherion-mmo/server.cjs';
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
function backup(path, tag){ if(fs.existsSync(path)) fs.writeFileSync(`${path}.bak_${tag}_${stamp}`, fs.readFileSync(path,'utf8'),'utf8'); }
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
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

// ================= server.cjs =================
if(fs.existsSync(serverPath)){
  backup(serverPath,'fix55');
  let sv=decode(fs.readFileSync(serverPath,'utf8'));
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
  if(!sv.includes('FIX55_EARLY_DROP_PICKUP_HANDLER')){
    const anchor="if(msg.type==='attackFx'){";
    const handler=`if(msg.type==='dropItem'){
      // FIX55_EARLY_DROP_PICKUP_HANDLER
      const p=players.get(id); if(!p) return;
      const it=msg.item||{};
      const safe={name:String(it.name||'Item').slice(0,30),icon:String(it.icon||'❔').slice(0,4),type:String(it.type||'item').slice(0,16),qty:1,atk:Math.round(Number(it.atk)||0),rarity:String(it.rarity||'common').slice(0,16),classReq:it.classReq?String(it.classReq).slice(0,16):undefined,itemIndex:Number.isFinite(Number(it.itemIndex))?Number(it.itemIndex):undefined,weaponIndex:Number.isFinite(Number(it.weaponIndex))?Number(it.weaponIndex):undefined};
      const drop={id:'drop_'+Date.now()+'_'+Math.floor(Math.random()*99999),clientDropId:msg.clientDropId?String(msg.clientDropId):'',ownerId:id,mode:p.mode||'field',x:nnum(msg.x,p.x),y:nnum(msg.y,p.y),item:safe,taken:false,pickableAt:Date.now()+300,createdAt:Date.now()};
      droppedItems.push(drop);
      broadcast({type:'dropSpawn',drop},null);
      return;
    }
    if(msg.type==='pickupDrop'){
      const d=droppedItems.find(x=>String(x.id)===String(msg.id)&&!x.taken);
      if(!d) return;
      d.taken=true;
      send(ws,{type:'dropPickup',dropId:d.id,item:d.item});
      broadcast({type:'dropRemove',dropId:d.id},null);
      return;
    }
    `+anchor;
    if(sv.includes(anchor)){ sv=sv.replace(anchor,handler); serverChanged=true; console.log('server: inserted early authoritative drop/pickup handler.'); }
    else console.log('server: attackFx anchor not found.');
  }
  fs.writeFileSync(serverPath,sv,'utf8');
  console.log(serverChanged?'server.cjs patched.':'server.cjs: no changes or already applied.');
}

// ================= App.jsx =================
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:', appPath); process.exit(1); }
backup(appPath,'fix55');
let s=decode(fs.readFileSync(appPath,'utf8'));
let changed=false;

// Remove old receive handlers only. Keep rendering/helpers for now.
for(const [needle,label] of [
  ['msg.type === "dropSpawn"','dropSpawn'],
  ['msg.type === "dropRemove"','dropRemove'],
  ['msg.type === "dropPickup"','dropPickup'],
]){
  const r=removeIfBlocksContaining(s, needle, label);
  s=r.src; if(r.count) changed=true;
}

// Add final helper overrides after old helper definitions, just before useItem.
if(!s.includes('function dropInventoryIndexFix55(')){
const helpers=`
function dropOffsetFix55(p) {
  if (p.dir === DIR.UP) return { dx: 0, dy: -TILE * 0.9 };
  if (p.dir === DIR.DOWN) return { dx: 0, dy: TILE * 0.9 };
  if (p.dir === DIR.LEFT) return { dx: -TILE * 0.9, dy: 0 };
  return { dx: TILE * 0.9, dy: 0 };
}
function payloadForDropFix55(item){ return { name:item.name, icon:item.icon, type:item.type||"item", qty:1, atk:item.atk||0, rarity:item.rarity||"common", classReq:item.classReq, itemIndex:typeof item.itemIndex==="number"?item.itemIndex:undefined, weaponIndex:typeof item.weaponIndex==="number"?item.weaponIndex:undefined }; }
function addDropItemToInventoryFix55(st,item,dropId=""){
  if(!st||!item)return;
  if(!window.__pickedDropIdsFix55) window.__pickedDropIdsFix55={};
  if(dropId && window.__pickedDropIdsFix55[dropId]) return;
  if(dropId) window.__pickedDropIdsFix55[dropId]=Date.now();
  if(typeof addInventoryItemFix22==="function"){ addInventoryItemFix22(st,item,item.qty||1); return; }
  const ex=st.inventory.find(i=>i.name===item.name&&i.type===item.type&&(i.atk||0)===(item.atk||0));
  if(ex && item.type!=="weapon") ex.qty=(ex.qty||1)+(item.qty||1); else st.inventory.push({...item,qty:item.qty||1});
}
function dropInventoryIndexFix55(idx){
  const st=stateRef.current; if(!st||!st.inventory||!st.inventory[idx])return;
  const now=Date.now();
  if(window.__lastDropFix55 && window.__lastDropFix55.idx===idx && now-window.__lastDropFix55.t<1000)return;
  window.__lastDropFix55={idx,t:now};
  const item=st.inventory[idx];
  if(item.type==="weapon" && st.player?.weapon?.name===item.name){ const atk=Number(st.player.weapon.atk||item.atk||0); st.player.atk=Math.max(1,(st.player.atk||1)-atk); st.player.weapon=null; spawnFloatingText(st,st.player.x,st.player.y-52,"装備解除","#fbbf24"); }
  const payload=payloadForDropFix55(item);
  if((item.qty||1)>1 && item.type!=="weapon") item.qty-=1; else st.inventory.splice(idx,1);
  const p=st.player, off=dropOffsetFix55(p), x=p.x+off.dx, y=p.y+off.dy;
  const clientDropId='cd55_'+now+'_'+Math.floor(Math.random()*99999);
  st.droppedItems=st.droppedItems||[];
  st.droppedItems.push({id:'local_'+clientDropId,clientDropId,mode:st.mode||'field',x,y,item:payload,taken:false,pickableAt:now+300});
  if(wsRef.current&&wsRef.current.readyState===WebSocket.OPEN) wsRef.current.send(JSON.stringify({type:"dropItem",clientDropId,x,y,mode:st.mode||"field",item:payload}));
  spawnFloatingText(st,p.x,p.y-38,"DROP "+(payload.icon||""),"#fbbf24");
}
function dropSelectedInventoryItemFix55(){ const st=stateRef.current; if(!st||!st.inventory?.length)return; const idx=Math.max(0,Math.min(st.inventory.length-1,Number(window.__selectedInvIndexFix52??0))); dropInventoryIndexFix55(idx); }
function nearestDroppedItemFix55(st){ if(!st||!st.droppedItems)return null; const p=st.player; let best=null,bd=Infinity; st.droppedItems.forEach(d=>{ if(!d||d._pickedFix55||d._picking||d.taken)return; if((d.mode||st.mode||"field")!==(st.mode||"field"))return; const dd=dist(p.x,p.y,d.x,d.y); if(dd<bd){bd=dd;best=d;} }); return bd<TILE*1.6?best:null; }
function pickupNearestDropFix55(){ const st=stateRef.current; const d=nearestDroppedItemFix55(st); if(!st||!d)return; const id=String(d.id||""); const now=Date.now(); if(!window.__pickPendingFix55) window.__pickPendingFix55={}; if(id&&window.__pickPendingFix55[id]&&now-window.__pickPendingFix55[id]<2500)return; if(id) window.__pickPendingFix55[id]=now; d._picking=true; d._pickedFix55=true; addDropItemToInventoryFix55(st,d.item,id); st.droppedItems=(st.droppedItems||[]).filter(x=>x!==d&&String(x.id)!==id); spawnFloatingText(st,st.player.x,st.player.y-45,(d.item?.icon||"")+" GET","#4ade80"); if(wsRef.current&&wsRef.current.readyState===WebSocket.OPEN&&!id.startsWith('local_')) wsRef.current.send(JSON.stringify({type:"pickupDrop",id:d.id})); }
// final aliases: old UI events now use fix55 path
function dropInventoryItemFix48(idx){ dropInventoryIndexFix55(idx); }
function dropInventoryItemFix49(idx){ dropInventoryIndexFix55(idx); }
function dropInventoryIndexFix50(idx){ dropInventoryIndexFix55(idx); }
function dropSelectedInventoryItemFix52(){ dropSelectedInventoryItemFix55(); }
function dropFirstInventoryItemFix50(){ dropSelectedInventoryItemFix55(); }
function pickupNearestDropFix50(){ pickupNearestDropFix55(); }
function pickupNearestDropFix52(){ pickupNearestDropFix55(); }
function pickupNearestDropFix53(){ pickupNearestDropFix55(); }
`;
let idx=s.indexOf('function useItem(idx)');
if(idx>=0){ s=s.slice(0,idx)+helpers+'\n'+s.slice(idx); changed=true; console.log('app: inserted final fix55 helper aliases before useItem.'); }
}

// One final receive handler. DropPickup is only used as server confirmation/removal; dedupe prevents adding twice.
if(!s.includes('FIX55_DROP_RECEIVE_HANDLER')){
const receive=`
      // FIX55_DROP_RECEIVE_HANDLER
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
        addDropItemToInventoryFix55(st, msg.item, rid);
        st.droppedItems = (st.droppedItems || []).filter((d) => String(d.id) !== rid);
        spawnFloatingText(st, st.player.x, st.player.y - 45, (msg.item.icon || "") + " GET", "#4ade80");
      }
`;
const idx=s.indexOf('      if (msg.type === "chat" && st) {');
if(idx>=0){ s=s.slice(0,idx)+receive+s.slice(idx); changed=true; console.log('app: inserted final clean drop receive handler.'); }
}

// Redirect calls that may have been inserted in key/buttons.
s=s.replace(/dropSelectedInventoryItemFix52\(\);/g, ()=>{changed=true; return 'dropSelectedInventoryItemFix55();';});
s=s.replace(/dropFirstInventoryItemFix50\(\);/g, ()=>{changed=true; return 'dropSelectedInventoryItemFix55();';});
s=s.replace(/pickupNearestDropFix5[023]\(\);/g, ()=>{changed=true; return 'pickupNearestDropFix55();';});
s=s.replace(/pickupNearestDropFix5[023]\(\)/g, ()=>{changed=true; return 'pickupNearestDropFix55()';});

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'fix55 applied.':'No changes made or already applied.');
console.log('Saved App.jsx:',appPath);
console.log('Done.');
