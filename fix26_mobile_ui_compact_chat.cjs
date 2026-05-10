// fix26_mobile_ui_compact_chat.cjs
// Mobile UI polish:
// - Replaces always-open mobile chat panel with small collapsible chat button/panel.
// - Compresses mobile HP/MP/EXP HUD so it hides less of the screen.
// - Keeps inventory, shop buttons, weapon display, and online status.
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(appPath)) { console.error('App.jsx not found:', appPath); process.exit(1); }
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${appPath}.bak_fix26_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break}return o}
s=decode(s);
let changed=false;

// 1) Remove old always-open mobile chat panel.
const chatRe=/\s*\{\/\*\s*MOBILE_CHAT_PANEL_FIX22\s*\*\/\}[\s\S]*?(?=\s*\{\/\*\s*MOBILE_STATUS_HUD\s*\*\/\})/;
if(chatRe.test(s)){
  s=s.replace(chatRe,'\n');
  console.log('Removed old always-open mobile chat panel.');
  changed=true;
}

// 2) Replace mobile HUD with compact version.
const hudRe=/\s*\{\/\*\s*MOBILE_STATUS_HUD\s*\*\/\}[\s\S]*?(?=\s*\{\/\*\s*MOBILE_TOUCH_CONTROLS\s*\*\/\})/;
const compactHud=`
{/* MOBILE_CHAT_COLLAPSE_FIX26 */}
{ui && (
  <details
    style={{
      position: "fixed",
      left: 10,
      bottom: 174,
      zIndex: 10000,
      display: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "block" : "none",
      color: "#fff",
      fontFamily: "'Noto Sans JP', sans-serif",
    }}
  >
    <summary
      style={{
        listStyle: "none",
        width: 46,
        height: 38,
        borderRadius: 14,
        display: "grid",
        placeItems: "center",
        background: "rgba(124,58,237,0.88)",
        border: "1px solid rgba(255,255,255,0.22)",
        boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
        fontWeight: 900,
        fontSize: 18,
      }}
    >💬</summary>
    <div
      style={{
        width: "min(320px, 86vw)",
        marginBottom: 6,
        padding: 8,
        borderRadius: 12,
        background: "rgba(0,0,0,0.68)",
        border: "1px solid rgba(255,255,255,0.16)",
        backdropFilter: "blur(6px)",
      }}
    >
      <div style={{ maxHeight: 72, overflowY: "auto", fontSize: 11, marginBottom: 6 }}>
        {(ui.chat || []).slice(-4).map((c, i) => (
          <div key={i}><span style={{ color: "#93c5fd", fontWeight: 900 }}>{c.from}:</span> <span>{c.text}</span></div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 5 }}>
        <input
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { sendChat(chatInput); setChatInput(""); } }}
          placeholder="チャット..."
          style={{ flex: 1, minWidth: 0, padding: "7px 9px", borderRadius: 9, border: "1px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.10)", color: "#fff", fontSize: 12 }}
        />
        <button
          onPointerDown={(e) => { e.preventDefault(); sendChat(chatInput); setChatInput(""); }}
          style={{ padding: "7px 10px", borderRadius: 9, border: "none", background: "#7c3aed", color: "#fff", fontSize: 12, fontWeight: 900 }}
        >送</button>
      </div>
    </div>
  </details>
)}

{/* MOBILE_STATUS_HUD */}
{ui && (
  <div
    style={{
      position: "fixed",
      left: 10,
      right: 10,
      bottom: ui.inShop ? 172 : 176,
      zIndex: 9998,
      display: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "block" : "none",
      padding: "7px 9px",
      borderRadius: 14,
      background: "rgba(0,0,0,0.52)",
      border: "1px solid rgba(255,255,255,0.16)",
      color: "#fff",
      backdropFilter: "blur(6px)",
      fontFamily: "'Noto Sans JP', sans-serif",
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 900, marginBottom: 4 }}>
      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Lv{ui.level} {playerName}</span>
      {ui.weapon && <span style={{ color: "#fbbf24", whiteSpace: "nowrap" }}>{ui.weapon.icon} +{ui.weapon.atk}</span>}
      <span style={{ marginLeft: "auto", color: "#ffd700", whiteSpace: "nowrap" }}>{"\\uD83D\\uDCB0"}{ui.gold}G</span>
    </div>
    {[
      ["HP", ui.hp, ui.maxHp, ui.hp / ui.maxHp > 0.5 ? "#4ade80" : ui.hp / ui.maxHp > 0.25 ? "#fbbf24" : "#ef4444"],
      ["MP", ui.mp, ui.maxMp, "#818cf8"],
      ["EXP", ui.exp, ui.expToNext, "#f97316"],
    ].map(([label, cur, max, color]) => (
      <div key={label} style={{ display: "grid", gridTemplateColumns: "34px 1fr 44px", alignItems: "center", gap: 5, margin: "2px 0", fontSize: 10 }}>
        <span style={{ color: "#cbd5e1", fontWeight: 800 }}>{label}</span>
        <div style={{ height: 8, borderRadius: 999, background: "rgba(255,255,255,0.10)", overflow: "hidden" }}>
          <div style={{ width: Math.max(0, Math.min(100, (cur / (max || 1)) * 100)) + "%", height: "100%", background: color, borderRadius: 999 }} />
        </div>
        <span style={{ textAlign: "right", color: "#cbd5e1" }}>{cur}/{max}</span>
      </div>
    ))}
    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 5, pointerEvents: "auto", overflowX: "auto" }}>
      {(ui.inventory || []).map((it, i) => (
        <button key={i} onPointerDown={(e) => { e.preventDefault(); useItem(i); }} style={{ minWidth: 36, height: 36, borderRadius: 10, border: "1px solid rgba(255,255,255,0.16)", background: it.type === "weapon" ? "rgba(251,191,36,0.14)" : "rgba(255,255,255,0.09)", color: "#fff", fontSize: 17, position: "relative" }} title={it.name}>
          {it.icon}<span style={{ position: "absolute", right: 3, bottom: 1, fontSize: 9, color: "#ffd700", fontWeight: 900 }}>{it.type === "weapon" ? "+" + it.atk : "x" + it.qty}</span>
        </button>
      ))}
      <span style={{ marginLeft: "auto", fontSize: 10, color: onlineStatus === "online" ? "#4ade80" : "#94a3b8", whiteSpace: "nowrap" }}>ONLINE: {onlineStatus}</span>
    </div>
    {ui.inShop && (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginTop: 6, pointerEvents: "auto" }}>
        {ITEM_TYPES.map((it, i) => (
          <button key={i} onPointerDown={(e) => { e.preventDefault(); buyItem(it); }} style={{ minHeight: 34, borderRadius: 10, border: "1px solid rgba(255,215,0,0.25)", background: "rgba(255,215,0,0.10)", color: "#fff", fontSize: 11, fontWeight: 900 }}>
            <span style={{ fontSize: 15 }}>{it.icon}</span> {it.price}G
          </button>
        ))}
      </div>
    )}
  </div>
)}
`;
if(hudRe.test(s)){
  s=s.replace(hudRe,'\n'+compactHud+'\n');
  console.log('Replaced mobile HUD with compact HUD + collapsible chat.');
  changed=true;
}else{
  const idx=s.indexOf('{/* MOBILE_TOUCH_CONTROLS */}');
  if(idx>=0){s=s.slice(0,idx)+compactHud+'\n'+s.slice(idx);console.log('Inserted compact HUD before touch controls.');changed=true;}
  else console.log('Could not find mobile HUD/touch controls anchor.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log(changed?'fix26 applied.':'No changes made.');
console.log('Saved App.jsx:',appPath);
console.log('Done.');
