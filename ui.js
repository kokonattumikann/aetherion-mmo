// ============================================================
// render/ui.js — UIコンポーネント・スタイル
// ============================================================

import React from "react";

/** HP/MPバーコンポーネント */
export function BarUI({ label, cur, max, color }) {
  const pct      = Math.max(0, Math.min(1, cur / (max || 1)));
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
          boxShadow: `0 0 10px ${color}66`,
        }} />
      </div>
    </div>
  );
}

/** モバイル用クールダウンバー */
export function MobileCdBar({ info, color = "#fbbf24" }) {
  const pct = Math.max(0, Math.min(100, (info?.ratio || 0) * 100));
  return (
    <>
      <div style={{ marginTop: 3, height: 4, borderRadius: 999, background: "rgba(255,255,255,0.18)", overflow: "hidden", width: "100%" }}>
        <div style={{ height: "100%", width: pct + "%", background: info?.active ? color : "rgba(74,222,128,0.9)", borderRadius: 999, transition: "width 0.08s linear" }} />
      </div>
      <div style={{ marginTop: 2, fontSize: 10, lineHeight: "10px", color: info?.active ? "#fde68a" : "#bbf7d0", fontWeight: 900 }}>
        {info?.text || "OK"}
      </div>
    </>
  );
}

/** 通常ボタンのスタイル */
export function btnStyle(color, outline = false) {
  return {
    padding:    "10px 10px",
    borderRadius: 12,
    border:     outline ? "1px solid rgba(255,255,255,0.16)" : "none",
    background: outline ? "rgba(255,255,255,0.06)" : `linear-gradient(135deg, ${color}, rgba(124,58,237,0.55))`,
    color:      "#fff",
    cursor:     "pointer",
    fontSize:   12,
    fontWeight: 900,
    fontFamily: "'Noto Sans JP', sans-serif",
  };
}

/** モバイル移動ボタンのスタイル */
export function mobileBtnStyle() {
  return {
    width:       52,
    height:      52,
    borderRadius: 14,
    border:      "1px solid rgba(255,255,255,0.22)",
    background:  "rgba(255,255,255,0.14)",
    color:       "#fff",
    fontWeight:  900,
    fontSize:    16,
    touchAction: "none",
  };
}

/** モバイルアクションボタンのスタイル */
export function mobileActionBtnStyle() {
  return {
    height:      50,
    borderRadius: 14,
    border:      "1px solid rgba(255,255,255,0.22)",
    background:  "rgba(124,58,237,0.76)",
    color:       "#fff",
    fontWeight:  900,
    fontSize:    13,
    touchAction: "none",
  };
}

/** 通常攻撃のCDを計算して返す */
export function getAttackCdInfo(player, cdMs) {
  const now      = Date.now();
  const readyAt  = Number(player?.basicAttackReadyAt || 0);
  const remainMs = Math.max(0, readyAt - now);
  return {
    active: remainMs > 0,
    text:   remainMs > 0 ? (remainMs / 1000).toFixed(1) + "s" : "OK",
    ratio:  remainMs > 0 ? remainMs / cdMs : 0,
  };
}

/** スキルのCDを計算して返す */
export function getSkillCdInfo(player, idx) {
  const sk    = player?.skills?.[idx];
  const cd    = Math.max(0, Number(sk?.cd || 0));
  const maxCd = Math.max(1, Number(sk?.maxCd || 1));
  return {
    active: cd > 0,
    text:   cd > 0 ? Math.ceil(cd / 60) + "s" : "OK",
    ratio:  cd > 0 ? cd / maxCd : 0,
  };
}
