// server.cjs - Eternal Quest server v9: fixes UP direction 0 and mode-aware player snapshots
const WebSocket=require('ws');
const PORT=process.env.PORT||3001;
const wss=new WebSocket.Server({port:PORT,path:'/ws'});
const TILE=40,COLS=30,ROWS=22;
const players=new Map();
let seed=975318642;
function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function ri(a,b){return Math.floor(rnd()*(b-a+1))+a}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function dist(a,b,c,d){return Math.hypot(a-c,b-d)}
function nnum(v,def=0){const n=Number(v);return Number.isFinite(n)?n:def}
const TT={GRASS:0,WATER:1,MOUNTAIN:2,FOREST:3,ROAD:4,TOWN:5,DUNGEON_ENTRANCE:6,SAND:7,WALL:8,FLOOR:9,DOOR:10,DUNGEON_WALL:11,DUNGEON_FLOOR:12,STAIRS_UP:13,STAIRS_DOWN:14};
const BLOCK=new Set([TT.WATER,TT.MOUNTAIN,TT.WALL,TT.DUNGEON_WALL]);
const monsterBase=[{hp:30,atk:6,exp:15,gold:8},{hp:50,atk:12,exp:30,gold:15},{hp:70,atk:18,exp:55,gold:25},{hp:120,atk:28,exp:110,gold:50},{hp:300,atk:55,exp:500,gold:200}];
function send(ws,msg){if(ws&&ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(msg))}
function broadcast(msg,except=null){const raw=JSON.stringify(msg);for(const c of wss.clients)if(c!==except&&c.readyState===WebSocket.OPEN)c.send(raw)}
function publicPlayer(p){if(!p)return p;const {ws,...rest}=p;return rest}
function snapshotPlayers(){return Array.from(players.values()).map(publicPlayer)}
function fieldMap(){const m=Array.from({length:ROWS},()=>Array(COLS).fill(TT.GRASS));for(let r=0;r<ROWS;r++){m[r][8]=TT.WATER;m[r][9]=TT.WATER;}for(let c=20;c<26;c++)for(let r=2;r<10;r++)m[r][c]=TT.MOUNTAIN;for(let c=2;c<7;c++)for(let r=12;r<18;r++)m[r][c]=TT.FOREST;for(let c=12;c<18;c++)for(let r=16;r<22;r++)m[r][c]=TT.SAND;for(let c=0;c<COLS;c++)m[10][c]=TT.ROAD;for(let r=0;r<ROWS;r++)m[r][14]=TT.ROAD;for(let c=10;c<=17;c++)for(let r=6;r<=13;r++)m[r][c]=TT.TOWN;for(let c=12;c<=15;c++)for(let r=9;r<=11;r++)m[r][c]=TT.ROAD;const sx0=12,sx1=15,sy0=7,sy1=10;for(let r=sy0;r<=sy1;r++)for(let c=sx0;c<=sx1;c++){const b=r===sy0||r===sy1||c===sx0||c===sx1;m[r][c]=b?TT.WALL:TT.FLOOR;}const dc=Math.floor((sx0+sx1)/2);m[sy1][dc]=TT.DOOR;m[sy1+1][dc]=TT.ROAD;m[18][24]=TT.DUNGEON_ENTRANCE;m[19][24]=TT.DUNGEON_ENTRANCE;return m}
function dungeonMap(){const m=Array.from({length:ROWS},()=>Array(COLS).fill(TT.DUNGEON_WALL));const rooms=[];for(let i=0;i<7;i++){const w=ri(4,9),h=ri(4,8),x=ri(1,COLS-w-2),y=ri(1,ROWS-h-2);const room={x,y,w,h,cx:x+Math.floor(w/2),cy:y+Math.floor(h/2)};rooms.push(room);for(let r=y;r<y+h;r++)for(let c=x;c<x+w;c++)m[r][c]=TT.DUNGEON_FLOOR;}rooms.sort((a,b)=>a.cx-b.cx);for(let i=0;i<rooms.length-1;i++){const a=rooms[i],b=rooms[i+1];for(let c=Math.min(a.cx,b.cx);c<=Math.max(a.cx,b.cx);c++)m[a.cy][c]=TT.DUNGEON_FLOOR;for(let r=Math.min(a.cy,b.cy);r<=Math.max(a.cy,b.cy);r++)m[r][b.cx]=TT.DUNGEON_FLOOR;}const entry=rooms[0]||{cx:2,cy:2},exit=rooms[rooms.length-1]||{cx:COLS-3,cy:ROWS-3};m[entry.cy][entry.cx]=TT.STAIRS_UP;m[exit.cy][exit.cx]=TT.STAIRS_DOWN;return{map:m,entry,exit}}
const FIELD=fieldMap();const DUNGEON=dungeonMap();
function pass(map,x,y){const c=Math.floor(x/TILE),r=Math.floor(y/TILE);if(c<0||c>=COLS||r<0||r>=ROWS)return false;return !BLOCK.has(map[r][c])}
function randomPass(map,mode){for(let i=0;i<800;i++){const c=ri(1,COLS-2),r=ri(1,ROWS-2),t=map[r][c];if(mode==='dungeon'){if(t===TT.DUNGEON_FLOOR)return{x:c*TILE+TILE/2,y:r*TILE+TILE/2}}else if(!BLOCK.has(t)&&t!==TT.TOWN&&t!==TT.FLOOR&&t!==TT.DOOR)return{x:c*TILE+TILE/2,y:r*TILE+TILE/2}}return{x:14*TILE+TILE/2,y:10*TILE+TILE/2}}
function reward(){const r=rnd();if(r<.38)return{kind:'item',itemIndex:0,qty:1};if(r<.62)return{kind:'item',itemIndex:1,qty:1};if(r<.76)return{kind:'item',itemIndex:2,qty:1};if(r<.94)return{kind:'gold',gold:ri(25,140)};return{kind:'weapon',weaponIndex:ri(0,5),qty:1}}
function spawnMonsters(prefix,count,map,mode){const arr=[];for(let i=0;i<count;i++){const ti=i===count-1?4:ri(0,3),b=monsterBase[ti],level=ri(1,8),maxHp=Math.round(b.hp*(1+level*.12)),p=randomPass(map,mode);arr.push({id:prefix+i,mode,typeIndex:ti,level,maxHp,hp:maxHp,atk:Math.round(b.atk*(1+level*.08)),alive:true,x:p.x,y:p.y,tx:p.x,ty:p.y,exp:b.exp+level*4,gold:b.gold+level*2,nextWander:Date.now()+ri(1200,3200),lastHit:0})}return arr}
function spawnChests(prefix,count,map,mode){const a=[];for(let i=0;i<count;i++){const p=randomPass(map,mode);a.push({id:prefix+i,mode,x:p.x,y:p.y,opened:false,reward:reward()})}return a}
const fieldMonsters=spawnMonsters('fm_',22,FIELD,'field');
const dungeonMonsters=spawnMonsters('dm_',16,DUNGEON.map,'dungeon');
const fieldChests=spawnChests('fc_',8,FIELD,'field');
const dungeonChests=spawnChests('dc_',8,DUNGEON.map,'dungeon');
function world(){return{fieldMonsters,dungeonMap:DUNGEON.map,dungeonEntry:{x:DUNGEON.entry.cx,y:DUNGEON.entry.cy},dungeonExit:{x:DUNGEON.exit.cx,y:DUNGEON.exit.cy},dungeonMonsters,fieldChests,dungeonChests}}
function nearest(m){let best=null,bd=Infinity;for(const p of players.values()){if((p.mode||'field')!==m.mode)continue;const d=dist(m.x,m.y,p.x,p.y);if(d<bd){bd=d;best=p}}return{p:best,d:bd}}
function tickMonsters(){const now=Date.now();for(const pack of [[fieldMonsters,FIELD,'field'],[dungeonMonsters,DUNGEON.map,'dungeon']]){const [arr,map,mode]=pack;for(const m of arr){if(!m.alive){
      // FIX27_DUNGEON_RESPAWN
      if(m.mode==='dungeon' && m.respawnAt && !m.warnedRespawn && Date.now()>=m.respawnAt-3000){
        // FIX28_RESPAWN_WARNING
        m.warnedRespawn=true;
        const wrp=randomPass(map,mode); m.respawnX=wrp.x; m.respawnY=wrp.y; broadcast({type:'spawnWarning',id:m.id,x:m.respawnX,y:m.respawnY,ms:3000},null); // FIX30_RESPAWN_POS_WARNING
      }
      if(m.mode==='dungeon' && m.respawnAt && Date.now()>=m.respawnAt){
        const rp=(m.respawnX&&m.respawnY)?{x:m.respawnX,y:m.respawnY}:randomPass(map,mode);
        m.x=rp.x; m.y=rp.y; m.tx=rp.x; m.ty=rp.y; m.respawnX=0; m.respawnY=0;
        m.hp=m.maxHp; m.alive=true; m.respawnAt=0; m.warnedRespawn=false; m.nextWander=Date.now()+ri(1000,3000);
      } else continue;
    }const np=nearest(m);if(np.p&&np.d<TILE*4.2){m.tx=np.p.x;m.ty=np.p.y}else if(!m.nextWander||now>m.nextWander){const p=randomPass(map,mode);m.tx=p.x;m.ty=p.y;m.nextWander=now+ri(1800,4200)}const dx=m.tx-m.x,dy=m.ty-m.y,len=Math.hypot(dx,dy);if(len>1){const sp=m.typeIndex===4?.8:1.1,nx=clamp(m.x+dx/len*sp,TILE/2,COLS*TILE-TILE/2),ny=clamp(m.y+dy/len*sp,TILE/2,ROWS*TILE-TILE/2);if(pass(map,nx,ny)){m.x=nx;m.y=ny}else{const p=randomPass(map,mode);m.tx=p.x;m.ty=p.y}}if(np.p&&np.d<TILE*.85&&now-(m.lastHit||0)>1200){m.lastHit=now;const dmg=Math.max(1,Math.round(m.atk||8));send(np.p.ws,{type:'playerDamage',dmg,monsterId:m.id}); broadcast({type:'playerHitFx',id:np.p.id,x:np.p.x,y:np.p.y,dmg,mode:np.p.mode||mode,monsterId:m.id},np.p.ws) /* FIX30_PLAYER_HIT_FX */}}}}
setInterval(tickMonsters,100);
wss.on('connection',ws=>{let id=null;send(ws,{type:'welcome',players:snapshotPlayers(),...world(),serverTime:Date.now()});ws.on('message',buf=>{let msg;try{msg=JSON.parse(buf.toString())}catch{return}if(msg.type==='hello'||msg.type==='update'){if(!msg.id)return;id=String(msg.id);const mode=msg.mode==='dungeon'?'dungeon':'field';players.set(id,{id,ws,name:String(msg.name||'Player').slice(0,16),class:msg.class||'warrior',x:nnum(msg.x),y:nnum(msg.y),dir:nnum(msg.dir,2),level:nnum(msg.level,1),animFrame:nnum(msg.animFrame,0),mode,updatedAt:Date.now()});broadcast({type:'player',player:publicPlayer(players.get(id))},ws);return}if(msg.type==='attackFx'){
      // FIX30_ATTACKFX_RELAY
      broadcast({type:'attackFx',id,x:nnum(msg.x),y:nnum(msg.y),tx:nnum(msg.tx),ty:nnum(msg.ty),mode:msg.mode||players.get(id)?.mode||'field',color:msg.color||'#e2e8f0',kind:msg.kind||'skill',count:nnum(msg.count,14)},ws);
      return;
    }
    if(msg.type==='skillProjectile'){
      // FIX32_SKILL_PROJECTILE_RELAY
      broadcast({type:'skillProjectile',id,mode:msg.mode||players.get(id)?.mode||'field',x:nnum(msg.x),y:nnum(msg.y),vx:nnum(msg.vx),vy:nnum(msg.vy),color:msg.color||'#fbbf24',life:nnum(msg.life,60),size:nnum(msg.size,5),kind:msg.kind||'projectile'},ws);
      return;
    }
    if(msg.type==='particleFx'){
      // FIX46_PARTICLEFX_RELAY
      broadcast({type:'particleFx',id,mode:msg.mode||players.get(id)?.mode||'field',x:nnum(msg.x),y:nnum(msg.y),color:msg.color||'#fbbf24',count:nnum(msg.count,10),kind:msg.kind||'fx'},ws);
      return;
    }
    if(msg.type==='chat'){broadcast({type:'chat',from:String(msg.from||'Player').slice(0,16),text:String(msg.text||'').slice(0,120)},ws);return}if(msg.type==='hitMonster'){const arr=String(msg.id).startsWith('dm_')?dungeonMonsters:fieldMonsters;const m=arr.find(x=>String(x.id)===String(msg.id));if(!m||!m.alive)return;const dmg=Math.max(1,Math.min(999,Math.round(Number(msg.dmg)||1)));m.hp=Math.max(0,m.hp-dmg);if(m.hp<=0){
        m.alive=false;
        // FIX27_MONSTER_CHEST_DROP
        if(m.mode==='dungeon') m.respawnAt=Date.now()+35000;
        send(ws,{type:'reward',exp:m.exp,gold:m.gold});
        // FIX28_DIRECT_ITEM_DROP
        if(rnd()<0.28){ send(ws,{type:'itemDrop',itemIndex:ri(0,2),qty:1}); }
        if(rnd()<0.18){
          const chestArr=String(m.id).startsWith('dm_')?dungeonChests:fieldChests;
          const prefix=String(m.id).startsWith('dm_')?'dc_drop_':'fc_drop_';
          const chest={id:prefix+Date.now()+'_'+Math.floor(rnd()*99999),mode:m.mode||'field',x:m.x,y:m.y,opened:false,reward:reward()};
          chestArr.push(chest);
          broadcast({type:'chestDrop',chest},null);
        }
      }broadcast({type:'monsterState',monster:m,dmg,attackerId:id},null);return}if(msg.type==='openChest'){const arr=String(msg.id).startsWith('dc_')?dungeonChests:fieldChests;const ch=arr.find(x=>String(x.id)===String(msg.id));if(!ch||ch.opened)return;ch.opened=true;send(ws,{type:'chestReward',chestId:ch.id,reward:ch.reward});broadcast({type:'chestOpen',chestId:ch.id},null);return}});ws.on('close',()=>{if(id){players.delete(id);broadcast({type:'leave',id})}})});
setInterval(()=>{const now=Date.now();for(const[id,p]of players.entries())if(now-p.updatedAt>15000){players.delete(id);broadcast({type:'leave',id})}broadcast({type:'state',players:snapshotPlayers(),...world(),serverTime:now})},250);
console.log(`Eternal Quest server v9 direction/mode fixed running on ws://localhost:${PORT}/ws`);
