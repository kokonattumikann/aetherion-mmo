// fix51_q_pick_weapon_drop.cjs
// Small stability/UX patch for drop/pick system:
// - Change DROP shortcut from D to Q, because D conflicts with right movement.
// - Keep pickup on F.
// - Update visible DROP button label to DROP/Q.
// - Add a larger mobile-friendly PICK ITEM button near the lower center.
// - If dropping an equipped weapon, subtract its ATK and unequip it.
// Does not touch projectile/moya logic.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) { console.error('App.jsx not found:', appPath); process.exit(1); }
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${appPath}.bak_fix51_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);
let changed=false;

// 1) Change D shortcut to Q in fix50 key handler.
const keyOld = `if (e.key === "d" || e.key === "D") { e.preventDefault(); dropFirstInventoryItemFix50(); }`;
const keyNew = `if (e.key === "q" || e.key === "Q") { e.preventDefault(); dropFirstInventoryItemFix50(); } // FIX51_DROP_Q_NOT_D`;
if(s.includes(keyOld)){
  s=s.replace(keyOld,keyNew);
  changed=true;
  console.log('Changed drop shortcut from D to Q.');
}else if(s.includes('dropFirstInventoryItemFix50();') && !s.includes('FIX51_DROP_Q_NOT_D')){
  console.log('Drop key handler exists but exact D-key pattern was not found. Check manually if D still drops.');
}

// 2) Update visible button labels from DROP/D to DROP/Q.
if(s.includes('>DROP/D</button>')){
  s=s.replaceAll('>DROP/D</button>','>DROP/Q</button>');
  changed=true;
  console.log('Updated DROP button label to DROP/Q.');
}

// 3) Add equipped weapon unequip behavior inside drop helpers.
function patchDropFunction(src, functionName){
  const start=src.indexOf(`function ${functionName}(`);
  if(start<0) return {src, did:false};
  const marker=`FIX51_UNEQUIP_ON_DROP_${functionName}`;
  const end=src.indexOf('\n}', start);
  if(src.slice(start, end>0?end:src.length).includes(marker)) return {src,did:false};
  const itemLineRegex=/const item\s*=\s*st\.inventory\[idx\];/;
  const local=src.slice(start, end>0?end:src.length);
  const m=local.match(itemLineRegex);
  if(!m) return {src,did:false};
  const insertAt=start+m.index+m[0].length;
  const code=`
  // ${marker}
  if (item && item.type === "weapon" && st.player?.weapon?.name === item.name) {
    const atkDropFix51 = Number(st.player.weapon.atk || item.atk || 0);
    st.player.atk = Math.max(1, (st.player.atk || 1) - atkDropFix51);
    st.player.weapon = null;
    spawnFloatingText(st, st.player.x, st.player.y - 52, "装備解除", "#fbbf24");
  }`;
  return {src:src.slice(0,insertAt)+code+src.slice(insertAt), did:true};
}
for(const fn of ['dropInventoryIndexFix50','dropInventoryItemFix49','dropInventoryItemFix48']){
  const r=patchDropFunction(s,fn);
  if(r.did){ s=r.src; changed=true; console.log('Patched equipped weapon unequip on drop in', fn); }
}

// 4) Add a bigger mobile-friendly PICK ITEM button. It calls the same nearest pickup function.
if(!s.includes('FIX51_MOBILE_PICK_ITEM_BUTTON')){
  const anchor='{/* FIX50_DROP_PICK_BUTTONS */}';
  const ui=`
{/* FIX51_MOBILE_PICK_ITEM_BUTTON */}
{ui && (
  <button
    onPointerDown={(e) => { e.preventDefault(); pickupNearestDropFix50(); }}
    style={{
      position: "fixed",
      left: "50%",
      transform: "translateX(-50%)",
      bottom: 202,
      zIndex: 10003,
      padding: "8px 14px",
      borderRadius: 999,
      border: "1px solid rgba(255,255,255,0.24)",
      background: "rgba(34,197,94,0.92)",
      color: "#fff",
      fontWeight: 900,
      fontSize: 12,
      pointerEvents: "auto",
      boxShadow: "0 6px 16px rgba(0,0,0,0.35)",
    }}
  >拾う / F</button>
)}
`;
  const idx=s.indexOf(anchor);
  if(idx>=0){
    s=s.slice(0,idx)+ui+'\n'+s.slice(idx);
    changed=true;
    console.log('Inserted mobile-friendly PICK ITEM button.');
  }else{
    const fallback='{/* MOBILE_CHAT_COLLAPSE_FIX26 */}';
    const fi=s.indexOf(fallback);
    if(fi>=0){ s=s.slice(0,fi)+ui+'\n'+s.slice(fi); changed=true; console.log('Inserted PICK ITEM button before mobile chat fallback.'); }
    else console.log('Could not find UI anchor for PICK ITEM button.');
  }
}

// 5) If old long-press handlers still call fix49 directly, strengthen guard window more.
s=s.replace(/now-window\.__lastDropFix49\.t<2500/g, ()=>{changed=true; return 'now-window.__lastDropFix49.t<3500';});
s=s.replace(/now-window\.__lastDropFix50\.t<700/g, ()=>{changed=true; return 'now-window.__lastDropFix50.t<1200';});

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'fix51 applied.':'No changes made or already applied.');
console.log('Saved App.jsx:', appPath);
console.log('Done.');
