// ============================================================
// data/items.js — アイテム・武器定義
// ============================================================

export const ITEM_TYPES = [
  { name: "ポーション", icon: "🧪", type: "consume", effect: { hp: 50 },           price:  50 },
  { name: "エーテル",   icon: "💧", type: "consume", effect: { mp: 40 },           price:  60 },
  { name: "万能薬",     icon: "⚗️", type: "consume", effect: { hp: 150, mp: 80 }, price: 200 },
];

export const WEAPON_TYPES = [
  { name: "木の剣",     icon: "🗡️", type: "weapon", atk:  3, price:  120, rarity: "common"    },
  { name: "鉄の剣",     icon: "⚔️", type: "weapon", atk:  8, price:  350, rarity: "rare"      },
  { name: "魔法の杖",   icon: "🔮", type: "weapon", atk:  6, price:  380, rarity: "rare",      classReq: "mage"    },
  { name: "狩人の弓",   icon: "🏹", type: "weapon", atk:  7, price:  360, rarity: "rare",      classReq: "archer"  },
  { name: "盗賊の短剣", icon: "🗡️", type: "weapon", atk:  5, price:  280, rarity: "rare",      classReq: "rogue"   },
  { name: "竜殺し",     icon: "🐉", type: "weapon", atk: 20, price: 1600, rarity: "legendary", classReq: "warrior" },
];
