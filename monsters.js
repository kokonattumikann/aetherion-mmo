// ============================================================
// data/monsters.js — モンスタータイプ定義
// ============================================================

export const MONSTER_TYPES = [
  { name: "スライム",   color: "#4ade80", hp:  30, atk:  6, def:  2, exp:  15, gold:   8, icon: "🟢", size: 0.75, family: "slime"    },
  { name: "ゴブリン",   color: "#86efac", hp:  50, atk: 12, def:  5, exp:  30, gold:  15, icon: "👺", size: 0.90, family: "goblin"   },
  { name: "スケルトン", color: "#e2e8f0", hp:  70, atk: 18, def:  8, exp:  55, gold:  25, icon: "💀", size: 0.95, family: "skeleton" },
  { name: "オーガ",     color: "#f97316", hp: 120, atk: 28, def: 15, exp: 110, gold:  50, icon: "👹", size: 1.15, family: "ogre"     },
  { name: "ドラゴン",   color: "#ef4444", hp: 300, atk: 55, def: 30, exp: 500, gold: 200, icon: "🐉", size: 1.35, family: "dragon"   },
];
