// fix9_online_mobile_shop.cjs
// Fix online sync visibility + add mobile shop buttons + mobile inventory HUD.
const fs=require('fs');
const appPath='C:/Users/kakik/aetherion-mmo/src/App.jsx';
const vitePath='C:/Users/kakik/aetherion-mmo/vite.config.js';
if(!fs.existsSync(appPath)){ console.error('App.jsx not found:',appPath); process.exit(1); }
let s=fs.readFileSync(appPath,'utf8');
const stamp=new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup=`${appPath}.bak_fix9_${stamp}`;
fs.writeFileSync(backup,s,'utf8');
console.log('Backup App.jsx:',backup);
function decode(t){let o=t;for(let i=0;i<3;i++){const b=o;o=o.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");if(o===b)break;}return o;}
s=decode(s);

// Ensure refs.
if(!s.includes('ONLINE_SYNC_REFS')){
  const needle='const footstepRef = useRef({ last: 0 });';
  if(s.includes(needle)){
    s=s.replace(needle, needle+`
  // ONLINE_SYNC_REFS
  const onlineIdRef = useRef('p_' + Math.random().toString(36).slice(2));
  const wsRef = useRef(null);
  const remotePlayersRef = useRef({});
  const [onlineStatus, setOnlineStatus] = useState('offline');`);
    console.log('Inserted online refs.');
  }else console.log('footstepRef anchor not found.');
}else if(!s.includes('onlineStatus')){
  s=s.replace('const remotePlayersRef = useRef({});','const remotePlayersRef = useRef({});\n  const [onlineStatus, setOnlineStatus] = useState(\'offline\');');
}

// Replace mobile HUD block with inventory + shop.
s=s.replace(/\s*\{\/\*\s*MOBILE_STATUS_HUD\s*\*\/\}[\s\S]*?(?=\s*\{\/\*\s*MOBILE_TOUCH_CONTROLS\s*\*\/\})/,'\n');
const mobileHud=`
{/* MOBILE_STATUS_HUD */}
{ui && (
  <div
    style={{
      position: "fixed",
      left: 10,
      right: 10,
      bottom: ui.inShop ? 245 : 205,
      zIndex: 9998,
      display: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "block" : "none",
      padding: "8px 10px",
      borderRadius: 14,
      background: "rgba(0,0,0,0.58)",
      border: "1px solid rgba(255,255,255,0.18)",
      color: "#fff",
      backdropFilter: "blur(6px)",
      fontFamily: "'Noto Sans JP', sans-serif",
    }}
  >
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, fontWeight: 900, marginBottom: 5 }}>
      <span>Lv{ui.level} {playerName}</span>
      <span style={{ color: "#ffd700" }}>{"\\uD83D\\uDCB0"}{ui.gold}G</span>
    </div>
    <BarUI label="HP" cur={ui.hp} max={ui.maxHp} color={ui.hp / ui.maxHp > 0.5 ? "#4ade80" : ui.hp / ui.maxHp > 0.25 ? "#fbbf24" : "#ef4444"} />
    <BarUI label="MP" cur={ui.mp} max={ui.maxMp} color="#818cf8" />
    <BarUI label="EXP" cur={ui.exp} max={ui.expToNext} color="#f97316" />
    <div style={{ display: "flex", gap: 6, marginTop: 6, pointerEvents: "auto", overflowX: "auto" }}>
      {(ui.inventory || []).map((it, i) => (
        <button key={i} onPointerDown={(e) => { e.preventDefault(); useItem(i); }} style={{ minWidth: 42, height: 42, borderRadius: 10, border: "1px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.10)", color: "#fff", fontSize: 18, position: "relative" }} title={it.name}>
          {it.icon}<span style={{ position: "absolute", right: 3, bottom: 1, fontSize: 10, color: "#ffd700", fontWeight: 900 }}>x{it.qty}</span>
        </button>
      ))}
    </div>
    {ui.inShop && (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginTop: 7, pointerEvents: "auto" }}>
        {ITEM_TYPES.map((it, i) => (
          <button key={i} onPointerDown={(e) => { e.preventDefault(); buyItem(it); }} style={{ minHeight: 38, borderRadius: 10, border: "1px solid rgba(255,215,0,0.25)", background: "rgba(255,215,0,0.10)", color: "#fff", fontSize: 11, fontWeight: 900 }}>
            <span style={{ fontSize: 16 }}>{it.icon}</span> {it.price}G
          </button>
        ))}
      </div>
    )}
    <div style={{ marginTop: 5, fontSize: 10, color: onlineStatus === "online" ? "#4ade80" : "#94a3b8" }}>ONLINE: {onlineStatus}</div>
  </div>
)}
`;
let idx=s.indexOf('{/* MOBILE_TOUCH_CONTROLS */}');
if(idx>=0){ s=s.slice(0,idx)+mobileHud+'\n'+s.slice(idx); console.log('Inserted mobile HUD with inventory/shop.'); }
else{ idx=s.indexOf('<div ref={panelRef}'); if(idx>=0){s=s.slice(0,idx)+mobileHud+'\n'+s.slice(idx); console.log('Inserted mobile HUD before panel.');} }

// Remove old online effect/sender/render if present.
s=s.replace(/\s*\/\/ ONLINE_SYNC_EFFECT[\s\S]*?\n\s*\}, \[screen\]\);/,'\n');
s=s.replace(/\s*\/\/ ONLINE_SYNC_SEND_UPDATE[\s\S]*?\n\s*\}/,'\n');
s=s.replace(/\s*\/\/ ONLINE_SYNC_RENDER_REMOTE_PLAYERS[\s\S]*?\n\s*\}\);\n/,'\n');

// Insert robust online effect.
if(!s.includes('ONLINE_SYNC_EFFECT_V2')){
const effect=`
  // ONLINE_SYNC_EFFECT_V2
  useEffect(() => {
    if (screen !== "game") return;
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const url = proto + "://" + window.location.host + "/ws";
    const ws = new WebSocket(url);
    wsRef.current = ws;
    setOnlineStatus("connecting");

    const sendHello = () => {
      const st = stateRef.current;
      if (!st || ws.readyState !== WebSocket.OPEN) return;
      const p = st.player;
      ws.send(JSON.stringify({ type: "hello", id: onlineIdRef.current, name: p.name, class: p.class, x: p.x, y: p.y, dir: p.dir, level: p.level, animFrame: p.animFrame }));
    };

    ws.onopen = () => { setOnlineStatus("online"); sendHello(); };
    ws.onerror = () => setOnlineStatus("error");
    ws.onclose = () => { if (wsRef.current === ws) wsRef.current = null; setOnlineStatus("offline"); };
    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      const st = stateRef.current;
      if ((msg.type === "welcome" || msg.type === "state") && Array.isArray(msg.players)) {
        const next = {};
        msg.players.forEach((pl) => { if (pl.id !== onlineIdRef.current) next[pl.id] = pl; });
        remotePlayersRef.current = next;
      }
      if (msg.type === "player" && msg.player && msg.player.id !== onlineIdRef.current) {
        remotePlayersRef.current = { ...remotePlayersRef.current, [msg.player.id]: msg.player };
      }
      if (msg.type === "leave" && msg.id) {
        const next = { ...remotePlayersRef.current };
        delete next[msg.id];
        remotePlayersRef.current = next;
      }
      if (msg.type === "chat" && st) {
        st.chat.push({ from: msg.from || "Player", text: msg.text || "" });
        if (st.chat.length > 30) st.chat.shift();
      }
    };
    return () => { try { ws.close(); } catch {} if (wsRef.current === ws) wsRef.current = null; };
  }, [screen]);
`;
idx=s.indexOf('  // loop 60fps');
if(idx>=0){ s=s.slice(0,idx)+effect+'\n'+s.slice(idx); console.log('Inserted online effect v2.'); }
else console.log('loop anchor not found.');
}

// Insert update sender.
if(!s.includes('ONLINE_SYNC_SEND_UPDATE_V2')){
const send=`
    // ONLINE_SYNC_SEND_UPDATE_V2
    if (s.tick % 6 === 0 && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "update", id: onlineIdRef.current, name: p.name, class: p.class, x: p.x, y: p.y, dir: p.dir, level: p.level, animFrame: p.animFrame }));
    }
`;
idx=s.indexOf('    if (s.tick % 3 === 0) {');
if(idx>=0){ s=s.slice(0,idx)+send+'\n'+s.slice(idx); console.log('Inserted update sender v2.'); }
else console.log('UI update anchor not found.');
}

// Chat send patch if not already in function.
if(!s.includes('ONLINE_SYNC_SEND_CHAT_V2')){
const pattern=/function\s+sendChat\(msg\)\s*\{[\s\S]*?if\s*\(s\.chat\.length\s*>\s*30\)\s*s\.chat\.shift\(\);\s*\}/;
const m=s.match(pattern);
if(m){
  const old=m[0];
  const repl=old.replace(/\n\}/, `
  // ONLINE_SYNC_SEND_CHAT_V2
  if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
    wsRef.current.send(JSON.stringify({ type: "chat", from: s.player.name, text: t }));
  }
}`);
  s=s.replace(old,repl); console.log('Patched chat send v2.');
}else console.log('sendChat function not found.');
}

// Insert remote render before local player.
if(!s.includes('ONLINE_SYNC_RENDER_REMOTE_PLAYERS_V2')){
const rr=`
  // ONLINE_SYNC_RENDER_REMOTE_PLAYERS_V2
  Object.values(remotePlayersRef.current || {}).forEach((op) => {
    const x = op.x - cam.x;
    const y = op.y - cam.y;
    if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
    drawSprite12(ctx, x, y, 3, op.dir ?? DIR.DOWN, op.animFrame ?? 0, classPalette(op.class || "warrior"));
    drawName(ctx, x, y, op.name || "Player", op.level || 1, false);
  });

`;
idx=s.indexOf('  // player');
if(idx>=0){ s=s.slice(0,idx)+rr+s.slice(idx); console.log('Inserted remote player render v2.'); }
else console.log('player render anchor not found.');
}

fs.writeFileSync(appPath,s,'utf8');
console.log('Saved App.jsx:',appPath);

// Rewrite vite config.
const viteBackup=fs.existsSync(vitePath)?`${vitePath}.bak_fix9_${stamp}`:null;
if(viteBackup) fs.writeFileSync(viteBackup, fs.readFileSync(vitePath,'utf8'),'utf8');
const vite=`import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    allowedHosts: [".trycloudflare.com"],
    proxy: {
      "/ws": { target: "ws://localhost:3001", ws: true },
    },
  },
});
`;
fs.writeFileSync(vitePath,vite,'utf8');
console.log('Saved vite.config.js.');
console.log('Done.');
