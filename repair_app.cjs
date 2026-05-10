// repair_app.cjs
// Eternal Quest App.jsx repair script
// Usage: node repair_app.cjs
const fs = require('fs');
const path = 'C:/Users/kakik/aetherion-mmo/src/App.jsx';
if (!fs.existsSync(path)) { console.error('App.jsx not found:', path); process.exit(1); }
let s = fs.readFileSync(path, 'utf8');
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const backup = `${path}.bak_repair_${stamp}`;
fs.writeFileSync(backup, s, 'utf8');
console.log('Backup:', backup);
function decodeHtmlEntities(text) {
  let out = text;
  for (let i = 0; i < 3; i++) {
    const before = out;
    out = out.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'");
    if (out === before) break;
  }
  return out;
}
s = decodeHtmlEntities(s);
// Remove broken/old mobile controls block, from marker to just before right panel.
s = s.replace(/\s*\{\/\*\s*MOBILE_TOUCH_CONTROLS\s*\*\/\}[\s\S]*?(?=<div\s+ref=\{panelRef\})/, '\n');
const mobileControls = `
{/* MOBILE_TOUCH_CONTROLS */}
<div
  style={{
    position: "fixed",
    left: 10,
    right: 10,
    bottom: 10,
    zIndex: 9999,
    display: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "flex" : "none",
    justifyContent: "space-between",
    alignItems: "flex-end",
    pointerEvents: "none",
    userSelect: "none",
    touchAction: "none",
  }}
>
  <div style={{ pointerEvents: "auto", display: "grid", gridTemplateColumns: "repeat(3, 52px)", gridTemplateRows: "repeat(3, 52px)", gap: 6, padding: 8, borderRadius: 16, background: "rgba(0,0,0,0.45)", border: "1px solid rgba(255,255,255,0.2)" }}>
    <div />
    <button style={mobileBtnStyle()} onPointerDown={(e) => { e.preventDefault(); keysRef.current["ArrowUp"] = true; }} onPointerUp={(e) => { e.preventDefault(); keysRef.current["ArrowUp"] = false; }} onPointerCancel={(e) => { e.preventDefault(); keysRef.current["ArrowUp"] = false; }}>U</button>
    <div />
    <button style={mobileBtnStyle()} onPointerDown={(e) => { e.preventDefault(); keysRef.current["ArrowLeft"] = true; }} onPointerUp={(e) => { e.preventDefault(); keysRef.current["ArrowLeft"] = false; }} onPointerCancel={(e) => { e.preventDefault(); keysRef.current["ArrowLeft"] = false; }}>L</button>
    <div />
    <button style={mobileBtnStyle()} onPointerDown={(e) => { e.preventDefault(); keysRef.current["ArrowRight"] = true; }} onPointerUp={(e) => { e.preventDefault(); keysRef.current["ArrowRight"] = false; }} onPointerCancel={(e) => { e.preventDefault(); keysRef.current["ArrowRight"] = false; }}>R</button>
    <div />
    <button style={mobileBtnStyle()} onPointerDown={(e) => { e.preventDefault(); keysRef.current["ArrowDown"] = true; }} onPointerUp={(e) => { e.preventDefault(); keysRef.current["ArrowDown"] = false; }} onPointerCancel={(e) => { e.preventDefault(); keysRef.current["ArrowDown"] = false; }}>D</button>
    <div />
  </div>
  <div style={{ pointerEvents: "auto", display: "grid", gridTemplateColumns: "repeat(2, 62px)", gap: 6, padding: 8, borderRadius: 16, background: "rgba(0,0,0,0.45)", border: "1px solid rgba(255,255,255,0.2)" }}>
    <button style={{ ...mobileActionBtnStyle(), gridColumn: "1 / span 2", background: "rgba(239,68,68,0.82)" }} onPointerDown={(e) => { e.preventDefault(); basicAttack(); }}>ATK</button>
    <button style={mobileActionBtnStyle()} onPointerDown={(e) => { e.preventDefault(); useSkill(0); }}>S1</button>
    <button style={mobileActionBtnStyle()} onPointerDown={(e) => { e.preventDefault(); useSkill(1); }}>S2</button>
    <button style={mobileActionBtnStyle()} onPointerDown={(e) => { e.preventDefault(); useSkill(2); }}>S3</button>
    <button style={mobileActionBtnStyle()} onPointerDown={(e) => { e.preventDefault(); useSkill(3); }}>S4</button>
  </div>
</div>
`;
const panelNeedle = '<div ref={panelRef}';
const panelIndex = s.indexOf(panelNeedle);
if (panelIndex < 0) { console.error('Could not find insertion point:', panelNeedle); process.exit(1); }
s = s.slice(0, panelIndex) + mobileControls + '\n' + s.slice(panelIndex);
const styleHelpers = `function mobileBtnStyle() {
  return { width: 52, height: 52, borderRadius: 14, border: "1px solid rgba(255,255,255,0.22)", background: "rgba(255,255,255,0.14)", color: "#fff", fontWeight: 900, fontSize: 16, touchAction: "none" };
}
function mobileActionBtnStyle() {
  return { height: 50, borderRadius: 14, border: "1px solid rgba(255,255,255,0.22)", background: "rgba(124,58,237,0.76)", color: "#fff", fontWeight: 900, fontSize: 13, touchAction: "none" };
}
`;
// Remove broken mobile style helper block(s) before btnStyle.
s = s.replace(/\s*function\s+mobileBtnStyle\s*\([\s\S]*?(?=function\s+btnStyle\s*\()/, '\n');
s = s.replace(/\s*function\s+mobileActionBtnStyle\s*\([\s\S]*?(?=function\s+btnStyle\s*\()/, '\n');
if (!/function\s+btnStyle\s*\(/.test(s)) { console.error('Could not find function btnStyle.'); process.exit(1); }
s = s.replace(/function\s+btnStyle\s*\(/, styleHelpers + '\nfunction btnStyle(');
s = s.replace(/position10,\s*/g, 'left: 10,\n    ');
fs.writeFileSync(path, s, 'utf8');
console.log('Repaired App.jsx');
console.log('Mobile controls inserted.');
console.log('Backup saved at:', backup);
