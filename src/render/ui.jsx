// render/ui.jsx — UIの見た目を描画するReactコンポーネント（JSXのみ）
// 計算用の関数（クールタイム計算・style生成など）は ./uiHelpers.js にあります

// モバイル操作画面の攻撃/スキルボタンに表示するクールタイムバー
export function MobileCdBar({ info, color = "#fbbf24" }) {
  const pct = Math.max(0, Math.min(100, (info?.ratio || 0) * 100));
  return (
    <>
      <div style={{ marginTop: 3, height: 4, borderRadius: 999, background: "rgba(255,255,255,0.18)", overflow: "hidden", width: "100%" }}>
        <div style={{ height: "100%", width: pct + "%", background: info?.active ? color : "rgba(74,222,128,0.9)", borderRadius: 999, transition: "width 0.08s linear" }} />
      </div>
      <div style={{ marginTop: 2, fontSize: 10, lineHeight: "10px", color: info?.active ? "#fde68a" : "#bbf7d0", fontWeight: 900 }}>{info?.text || "OK"}</div>
    </>
  );
}

// HP/MPなどのステータスバー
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
