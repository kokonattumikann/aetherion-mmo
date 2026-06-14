// render/ui.js — UIコンポーネント・スタイル
import React from "react";
import { BASIC_ATTACK_CD_MS } from "../constants.js";

export function BarUI({ label, cur, max, color }) {
  const pct = Math.max(0, Math.min(1, cur / (max || 1)));
  const widthStr = (pct * 100) + "%";
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#94a3b8", marginBottom: 3 }}>
        <span>{label}</span>
        <span>{cur}/{max}</span>
      </div>
      <div style={{ height: 10, background: "rgba(255,255,255,0.08)", borderRadius: 6, overflow: "hidden" }}>
        <div style={{
          height: "100%",
          width: widthStr,
          background: color,
          borderRadius: 6,
          transition: "width 0.15s linear",
          boxShadow: "0 0 10px " + color + "66",
        }} />
      </div>
    </div>
  );
}
export function mobileBtnStyle() {
  return { width: 52, height: 52, borderRadius: 14, border: "1px solid rgba(255,255,255,0.22)", background: "rgba(255,255,255,0.14)", color: "#fff", fontWeight: 900, fontSize: 16, touchAction: "none" };
}
export function mobileActionBtnStyle() {
  return { height: 50, borderRadius: 14, border: "1px solid rgba(255,255,255,0.22)", background: "rgba(124,58,237,0.76)", color: "#fff", fontWeight: 900, fontSize: 13, touchAction: "none" };
}

export function btnStyle(color, outline = false) {
  return {
    padding: "10px 10px",
    borderRadius: 12,
    border: outline ? "1px solid rgba(255,255,255,0.16)" : "none",
    background: outline ? "rgba(255,255,255,0.06)" : `linear-gradient(135deg, ${color}, rgba(124,58,237,0.55))`,
    color: "#fff",
    cursor: "pointer",
    fontSize: 12,
    fontWeight: 900,
    fontFamily: "'Noto Sans JP', sans-serif",
  };
}



