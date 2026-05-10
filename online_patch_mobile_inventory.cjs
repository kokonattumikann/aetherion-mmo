// online_patch_mobile_inventory.cjs
// Patches App.jsx for:
// - Mobile inventory buttons in lower HUD
// - PC EXP bar if missing
// - WebSocket multiplayer sync: position/name/class/dir/level/chat
// Also rewrites vite.config.js to allow Cloudflare Tunnel and proxy /ws -> localhost:3001
const fs = require('fs');
const appPath = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
const vitePath = 'C:/Users/kakik/aetherion-mmo/vite.config.js';

if (!fs.existsSync(appPath)) { console.error('App.jsx not found:', appPath); process.exit(1); }
let s = fs.readFileSync(appPath, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
const backup = `${appPath}.bak_online_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup App.jsx:', backup);

function decodeHtmlEntities(text){
  let out=text;
  for(let i=0;i<3;i++){
    const before=out;
    out=out.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'");
    if(out===before) break;
  }
  return out;
}
s = decodeHtmlEntities(s);

// 1) PC EXP bar.
if (!s.includes('label="EXP"')) {
  const mpLine = '<BarUI label="MP" cur={ui.mp} max={ui.maxMp} color="#818cf8" />';
  if (s.includes(mpLine)) {
    s = s.replace(mpLine, mpLine + '\n    <BarUI label="EXP" cur={ui.exp} max={ui.expToNext} color="#f97316" />');
    console.log('Added EXP bar after MP bar.');
  }
}

// 2) Replace mobile status HUD with inventory-aware lower HUD.
s = s.replace(/\s*\{\/\*\s*MOBILE_STATUS_HUD\s*\*\/\}[\s\S]*?(?=\s*\{\/\*\s*MOBILE_TOUCH_CONTROLS\s*\*\/\})/, '\n');
const mobileHud = `
{/* MOBILE_STATUS_HUD */}
{ui && (
  <div
    style={{
      position: "fixed",
      left: 10,
      right: 10,
      bottom: 205,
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
        <button
          key={i}
          onPointerDown={(e) => { e.preventDefault(); useItem(i); }}
          style={{
            minWidth: 42,
            height: 42,
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.18)",
            background: "rgba(255,255,255,0.10)",
            color: "#fff",
            fontSize: 18,
            position: "relative",
          }}
          title={it.name}
        >
          {it.icon}
          <span style={{ position: "absolute", right: 3, bottom: 1, fontSize: 10, color: "#ffd700", fontWeight: 900 }}>x{it.qty}</span>
        </button>
      ))}
    </div>
  </div>
)}
`;
let idx = s.indexOf('{/* MOBILE_TOUCH_CONTROLS */}');
if (idx >= 0) {
  s = s.slice(0, idx) + mobileHud + '\n' + s.slice(idx);
  console.log('Inserted mobile HUD with inventory.');
} else {
  idx = s.indexOf('<div ref={panelRef}');
  if (idx >= 0) {
    s = s.slice(0, idx) + mobileHud + '\n' + s.slice(idx);
    console.log('Inserted mobile HUD with inventory before panel.');
  } else console.log('Mobile HUD insertion point not found.');
}

// 3) Add online refs after footstepRef.
if (!s.includes('ONLINE_SYNC_REFS')) {
  const needle = 'const footstepRef = useRef({ last: 0 });';
  const repl = needle + `
  // ONLINE_SYNC_REFS
  const onlineIdRef = useRef("p_" + Math.random().toString(36).slice(2));
  const wsRef = useRef(null);
  const remotePlayersRef = useRef({});`;
  if (s.includes(needle)) {
    s = s.replace(needle, repl);
    console.log('Inserted online refs.');
  } else console.log('footstepRef anchor not found.');
}

// 4) Add WebSocket effect before loop.
if (!s.includes('ONLINE_SYNC_EFFECT')) {
  const effect = `
  // ONLINE_SYNC_EFFECT
  useEffect(() => {
    if (screen !== "game") return;
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(proto + "://" + window.location.host + "/ws");
    wsRef.current = ws;

    ws.onopen = () => {
      const st = stateRef.current;
      if (!st) return;
      const p = st.player;
      ws.send(JSON.stringify({ type: "hello", id: onlineIdRef.current, name: p.name, class: p.class, x: p.x, y: p.y, dir: p.dir, level: p.level, animFrame: p.animFrame }));
    };

    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      const st = stateRef.current;
      if (msg.type === "welcome" && Array.isArray(msg.players)) {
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

    ws.onclose = () => { if (wsRef.current === ws) wsRef.current = null; };
    return () => { try { ws.close(); } catch {} if (wsRef.current === ws) wsRef.current = null; };
  }, [screen]);
`;
  const anchor = '  // loop 60fps';
  idx = s.indexOf(anchor);
  if (idx >= 0) {
    s = s.slice(0, idx) + effect + '\n' + s.slice(idx);
    console.log('Inserted online WebSocket effect.');
  } else console.log('loop anchor not found.');
}

// 5) Send updates from update loop.
if (!s.includes('ONLINE_SYNC_SEND_UPDATE')) {
  const sendCode = `
    // ONLINE_SYNC_SEND_UPDATE
    if (s.tick % 6 === 0 && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "update", id: onlineIdRef.current, name: p.name, class: p.class, x: p.x, y: p.y, dir: p.dir, level: p.level, animFrame: p.animFrame }));
    }
`;
  const anchor = '    if (s.tick % 3 === 0) {';
  idx = s.indexOf(anchor);
  if (idx >= 0) {
    s = s.slice(0, idx) + sendCode + '\n' + s.slice(idx);
    console.log('Inserted online update sender.');
  } else console.log('UI update anchor not found.');
}

// 6) Send chat online.
if (!s.includes('ONLINE_SYNC_SEND_CHAT')) {
  const pattern = /function\s+sendChat\(msg\)\s*\{[\s\S]*?if\s*\(s\.chat\.length\s*>\s*30\)\s*s\.chat\.shift\(\);\s*\}/;
  const m = s.match(pattern);
  if (m) {
    const old = m[0];
    const replacement = old.replace(/\n\}/, `
  // ONLINE_SYNC_SEND_CHAT
  if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
    wsRef.current.send(JSON.stringify({ type: "chat", from: s.player.name, text: t }));
  }
}`);
    s = s.replace(old, replacement);
    console.log('Patched sendChat for online chat.');
  } else console.log('sendChat function not found.');
}

// 7) Render remote players before local player.
if (!s.includes('ONLINE_SYNC_RENDER_REMOTE_PLAYERS')) {
  const remoteRender = `
  // ONLINE_SYNC_RENDER_REMOTE_PLAYERS
  Object.values(remotePlayersRef.current || {}).forEach((op) => {
    const x = op.x - cam.x;
    const y = op.y - cam.y;
    if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
    drawSprite12(ctx, x, y, 3, op.dir ?? DIR.DOWN, op.animFrame ?? 0, classPalette(op.class || "warrior"));
    drawName(ctx, x, y, op.name || "Player", op.level || 1, false);
  });

`;
  const anchor = '  // player';
  idx = s.indexOf(anchor);
  if (idx >= 0) {
    s = s.slice(0, idx) + remoteRender + s.slice(idx);
    console.log('Inserted remote player rendering.');
  } else console.log('player render anchor not found.');
}

fs.writeFileSync(appPath, s, 'utf8');
console.log('Saved App.jsx:', appPath);

// 8) Rewrite vite.config.js with Cloudflare allowed host and /ws proxy.
const viteBackup = fs.existsSync(vitePath) ? `${vitePath}.bak_online_${stamp}` : null;
if (viteBackup) fs.writeFileSync(viteBackup, fs.readFileSync(vitePath, 'utf8'), 'utf8');
const viteConfig = `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    allowedHosts: [".trycloudflare.com"],
    proxy: {
      "/ws": {
        target: "ws://localhost:3001",
        ws: true,
      },
    },
  },
});
`;
fs.writeFileSync(vitePath, viteConfig, 'utf8');
console.log('Saved vite.config.js:', vitePath);
if (viteBackup) console.log('Backup vite.config.js:', viteBackup);
console.log('Done.');
