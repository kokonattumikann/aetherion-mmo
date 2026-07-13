// render/uiHelpers.js — UI用の計算関数・スタイル関数（JSXを含まない）
import { BASIC_ATTACK_CD_MS } from "../constants.js";

// 通常攻撃のクールタイム情報を計算する
export function getAttackCdInfo(ui) {
  const now = Date.now();
  const readyAt = Number(ui?.basicAttackReadyAt || 0);
  const cdMs = BASIC_ATTACK_CD_MS;
  const remainMs = Math.max(0, readyAt - now);
  return { active: remainMs > 0, text: remainMs > 0 ? (remainMs / 1000).toFixed(1) + "s" : "OK", ratio: remainMs > 0 ? remainMs / cdMs : 0 };
}

// スキルのクールタイム情報を計算する
export function getSkillCdInfo(ui, idx) {
  const sk = ui?.skills?.[idx];
  const cd = Math.max(0, Number(sk?.cd || 0));
  const maxCd = Math.max(1, Number(sk?.maxCd || sk?.cooldown || sk?.cooldownMax || sk?.baseCd || sk?.cdMax || sk?.cd || 1));
  return { active: cd > 0, text: cd > 0 ? Math.ceil(cd / 60) + "s" : "OK", ratio: cd > 0 ? cd / maxCd : 0 };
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
