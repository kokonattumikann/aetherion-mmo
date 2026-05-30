const fs = require("fs");

const p = "C:\\Users\\k8");const p = "C:\\Users\\kakik\\aetherion-mmo\\src\\App.jsx";
console.log("Backup:", bak);

if (s.includes("MOBILE_TOUCH_CONTROLS")) {
  console.log("Mobile controls already exist. skipped.");
  process.exit(0);
}

const mobile = [
'        {/* MOBILE_TOUCH_CONTROLS */}',
'        <div style={{ position: "fixed", left: 12, right: 12, bottom: 12, zIndex: 9999, display: "flex", justifyContent: "space-between", alignItems: "flex-end", pointerEvents: "none", touchAction: "none", userSelect: "none" }}>',
'          <div style={{ pointerEvents: "auto", display: "grid", gridTemplateColumns: "repeat(3, 54px)", gridTemplateRows: "repeat(3, 54px)", gap: 6, padding: 10, borderRadius: 18, background: "rgba(0,0,0,0.42)", border: "1px solid rgba(255,255,255,0.2)" }}>',
'            <div />',
'            <button style={{ width: 54, height: 54, borderRadius: 14, background: "rgba(255,255,255,0.14)", color: "#fff", fontWeight: 900 }} onPointerDown={(e)=>{e.preventDefault();keysRef.current["ArrowUp"]=true;}} onPointerUp={(e)=>{e.preventDefault();keysRef.current["ArrowUp"]=false;}} onPointerCancel={(e)=>{e.preventDefault();keysRef.current["ArrowUp"]=false;}}>▲</button>',
'            <div />',
'            <button style={{ width: 54, height: 54, borderRadius: 14, background: "rgba(255,255,255,0.14)", color: "#fff", fontWeight: 900 }} onPointerDown={(e)=>{e.preventDefault();keysRef.current["ArrowLeft"]=true;}} onPointerUp={(e)=>{e.preventDefault();keysRef.current["ArrowLeft"]=false;}} onPointerCancel={(e)=>{e.preventDefault();keysRef.current["ArrowLeft"]=false;}}>◀</button>',
'            <div />',
'            <button style={{ width: 54, height: 54, borderRadius: 14, background: "rgba(255,255,255,0.14)", color: "#fff", fontWeight: 900 }} onPointerDown={(e)=>{e.preventDefault();keysRef.current["ArrowRight"]=true;}} onPointerUp={(e)=>{e.preventDefault();keysRef.current["ArrowRight"]=false;}} onPointerCancel={(e)=>{e.preventDefault();keysRef.current["ArrowRight"]=false;}}>▶</button>',
'            <div />',
'            <button style={{ width: 54, height: 54, borderRadius: 14, background: "rgba(255,255,255,0.14)", color: "#fff", fontWeight: 900 }} onPointerDown={(e)=>{e.preventDefault();keysRef.current["ArrowDown"]=true;}} onPointerUp={(e)=>{e.preventDefault();keysRef.current["ArrowDown"]=false;}} onPointerCancel={(e)=>{e.preventDefault();keysRef.current["ArrowDown"]=false;}}>▼</button>',
'            <div />',
'          </div>',
'          <div style={{ pointerEvents: "auto", display: "grid", gridTemplateColumns: "repeat(2, 64px)", gap: 8, padding: 10, borderRadius: 18, background: "rgba(0,0,0,0.42)", border: "1px solid rgba(255,255,255,0.2)" }}>',
'            <button style={{ gridColumn: "1 / span 2", height: 52, borderRadius: 14, background: "rgba(239,68,68,0.82)", color: "#fff", fontWeight: 900 }} onPointerDown={(e)=>{e.preventDefault();basicAttack();}}>攻撃</button>',
'            <button style={{ height: 50, borderRadius: 14, background: "rgba(124,58,237,0.76)", color: "#fff", fontWeight: 900 }} onPointerDown={(e)=>{e.preventDefault();useSkill(0);}}>S1</button>',
'            <button style={{ height: 50, borderRadius: 14, background: "rgba(124,58,237,0.76)", color: "#fff", fontWeight: 900 }} onPointerDown={(e)=>{e.preventDefault();useSkill(1);}}>S2</button>',
'            <button style={{ height: 50, borderRadius: 14, background: "rgba(124,58,237,0.76)", color: "#fff", fontWeight: 900 }} onPointerDown={(e)=>{e.preventDefault();useSkill(2);}}>S3</button>',
'            <button style={{ height: 50, borderRadius: 14, background: "rgba(124,58,237,0.76)", color: "#fff", fontWeight: 900 }} onPointerDown={(e)=>{e.preventDefault();useSkill(3);}}>S4</button>',
'          </div>',
'        </div>'
].join("\\n");

const needle = '<div ref={panelRef}';
const idx = s.indexOf(needle);

if (idx === -1) {
  throw new Error("挿入位置が見つかりません: <div ref={panelRef}");
}

s = s.slice(0, idx) + mobile + "\\n" + s.slice(idx);

fs.writeFileSync(p, s, "utf8");
console.log("Inserted mobile controls.");
console.log("Saved:", p);
let s = fs.readFileSync(p, "utf8");

const bak = p + ".bak6_" + new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
