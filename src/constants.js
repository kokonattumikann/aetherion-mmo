// constants.js — ゲーム全体の定数・クラス・モンスター・アイテム定義
// ★ クラス追加 → CLASSES
// ★ モンスター追加 → MONSTER_TYPES
// ★ アイテム追加 → ITEM_TYPES / WEAPON_TYPES

export const BASIC_ATTACK_CD_MS = 320;
export const SAVE_KEY = "eternalQuestSaveV1";
export const MAX_DUNGEON_FLOORS = 5;
export const DOWNED_GRACE_MS = 12000;
export const TILE = 40;
export const COLS = 30;
export const ROWS = 22;
export const VIEW_COLS = 16;
export const VIEW_ROWS = 13;
export const BASE_W = VIEW_COLS * TILE;
export const BASE_H = VIEW_ROWS * TILE;
export const PANEL_W = 320;

export const DIR = { UP: 0, RIGHT: 1, DOWN: 2, LEFT: 3 };

export const TILE_TYPES = {
  GRASS: 0,
  WATER: 1,
  MOUNTAIN: 2,
  FOREST: 3,
  ROAD: 4,
  TOWN: 5,
  DUNGEON_ENTRANCE: 6,
  SAND: 7,
  WALL: 8,
  FLOOR: 9,
  DOOR: 10,
  DUNGEON_WALL: 11,
  DUNGEON_FLOOR: 12,
  STAIRS_UP: 13,
  STAIRS_DOWN: 14,
};

export const TILE_COLORS = {
  [TILE_TYPES.GRASS]: ["#2d6a2d", "#3a7d3a", "#256025"],
  [TILE_TYPES.WATER]: ["#1a5fa8", "#1e6ebf", "#1650a0"],
  [TILE_TYPES.MOUNTAIN]: ["#8b7355", "#9e8a6a", "#7a6348"],
  [TILE_TYPES.FOREST]: ["#1a4d1a", "#1f5c1f", "#163f16"],
  [TILE_TYPES.ROAD]: ["#c8a96e", "#d4b87a", "#bc9c5e"],
  [TILE_TYPES.TOWN]: ["#a0522d", "#b8622d", "#8b4513"],
  [TILE_TYPES.DUNGEON_ENTRANCE]: ["#18113a", "#231650", "#31206b"],
  [TILE_TYPES.SAND]: ["#d4c27a", "#e0ce8a", "#c8b66a"],
  [TILE_TYPES.WALL]: ["#374151", "#4b5563", "#2b3440"],
  [TILE_TYPES.FLOOR]: ["#6b4f2a", "#7a5c3a", "#5c4322"],
  [TILE_TYPES.DOOR]: ["#8b5a2b", "#a0682d", "#6f4320"],
  [TILE_TYPES.DUNGEON_WALL]: ["#070a12", "#0b1020", "#111827"],
  [TILE_TYPES.DUNGEON_FLOOR]: ["#334155", "#3f4f63", "#475569"],
  [TILE_TYPES.STAIRS_UP]: ["#64748b", "#94a3b8", "#475569"],
  [TILE_TYPES.STAIRS_DOWN]: ["#475569", "#64748b", "#334155"],
};

export const PASS_BLOCK = new Set([TILE_TYPES.WATER, TILE_TYPES.MOUNTAIN, TILE_TYPES.WALL, TILE_TYPES.DUNGEON_WALL]);

export const CLASSES = {
  warrior: {
    name: "戦士",
    color: "#e8742a",
    hp: 120,
    mp: 40,
    atk: 22,
    def: 18,
    spd: 3,
    icon: "⚔️",
    skills: [
      { name: "斬撃", mp: 15, cd: 90, unlock: 1, kind: "aoe", power: 1.4, range: 2.0, color: "#fbbf24" },
      { name: "防御強化", mp: 20, cd: 240, unlock: 3, kind: "buff", power: 0, range: 0, color: "#60a5fa" },
      { name: "怒涛の一撃", mp: 35, cd: 360, unlock: 7, kind: "aoe", power: 2.2, range: 2.8, color: "#fb7185" },
      { name: "回転斬り", mp: 55, cd: 540, unlock: 12, kind: "aoe", power: 3.0, range: 3.2, color: "#f97316" },
    ],
  },
  mage: {
    name: "魔法使い",
    color: "#8b5cf6",
    hp: 70,
    mp: 130,
    atk: 30,
    def: 8,
    spd: 4,
    icon: "🔮",
    skills: [
      { name: "火球", mp: 18, cd: 90, unlock: 1, kind: "proj", power: 1.5, range: 7.0, color: "#f97316" },
      { name: "氷結", mp: 28, cd: 210, unlock: 4, kind: "slow", power: 1.3, range: 6.0, color: "#60a5fa" },
      { name: "大爆発", mp: 55, cd: 420, unlock: 9, kind: "aoe", power: 2.6, range: 4.0, color: "#f472b6" },
      { name: "メテオ", mp: 80, cd: 720, unlock: 15, kind: "aoe", power: 4.0, range: 5.0, color: "#ef4444" },
    ],
  },
  archer: {
    name: "弓使い",
    color: "#22c55e",
    hp: 90,
    mp: 70,
    atk: 26,
    def: 12,
    spd: 5,
    icon: "🏹",
    skills: [
      { name: "連射", mp: 14, cd: 90, unlock: 1, kind: "multi", power: 0.9, range: 8.0, color: "#a7f3d0" },
      { name: "貫通矢", mp: 26, cd: 240, unlock: 5, kind: "pierce", power: 1.6, range: 9.0, color: "#fbbf24" },
      { name: "鷹の目", mp: 30, cd: 360, unlock: 8, kind: "buff", power: 0, range: 0, color: "#60a5fa" },
      { name: "雨あられ", mp: 60, cd: 600, unlock: 14, kind: "aoe", power: 2.8, range: 4.5, color: "#34d399" },
    ],
  },
  healer: {
    name: "聖職者",
    color: "#fbbf24",
    hp: 115,
    mp: 180,
    atk: 28,
    def: 20,
    spd: 4.2,
    icon: "✨",
    skills: [
      { name: "治癒", mp: 10, cd: 80, unlock: 1, kind: "heal", power: 3.2, range: 7.0, color: "#4ade80" },
      { name: "聖光", mp: 24, cd: 120, unlock: 1, kind: "aoe", power: 2.4, range: 4.3, color: "#fde68a" },
      { name: "復活", mp: 40, cd: 360, unlock: 5, kind: "revive", power: 0, range: 7.0, color: "#fef08a" },
      { name: "神域", mp: 60, cd: 420, unlock: 8, kind: "buff", power: 0, range: 7.0, color: "#fbbf24" },
    ],
  },
  rogue: {
    name: "盗賊",
    color: "#06b6d4",
    hp: 95,
    mp: 55,
    atk: 24,
    def: 10,
    spd: 6,
    icon: "🗡️",
    skills: [
      { name: "奇襲", mp: 14, cd: 120, unlock: 1, kind: "dash", power: 1.8, range: 2.5, color: "#22d3ee" },
      { name: "毒刃", mp: 20, cd: 210, unlock: 4, kind: "dot", power: 1.1, range: 2.0, color: "#a78bfa" },
      { name: "煙幕", mp: 25, cd: 330, unlock: 7, kind: "evade", power: 0, range: 0, color: "#94a3b8" },
      { name: "影連撃", mp: 50, cd: 540, unlock: 13, kind: "multi", power: 2.6, range: 2.4, color: "#67e8f9" },
    ],
  },
};

export const MONSTER_TYPES = [
  { name: "スライム", color: "#4ade80", hp: 30, atk: 6, def: 2, exp: 15, gold: 8, icon: "🟢", size: 0.75, family: "slime" },
  { name: "ゴブリン", color: "#86efac", hp: 50, atk: 12, def: 5, exp: 30, gold: 15, icon: "👺", size: 0.9, family: "goblin" },
  { name: "スケルトン", color: "#e2e8f0", hp: 70, atk: 18, def: 8, exp: 55, gold: 25, icon: "💀", size: 0.95, family: "skeleton" },
  { name: "オーガ", color: "#f97316", hp: 120, atk: 28, def: 15, exp: 110, gold: 50, icon: "👹", size: 1.15, family: "ogre" },
  { name: "ドラゴン", color: "#ef4444", hp: 300, atk: 55, def: 30, exp: 500, gold: 200, icon: "🐉", size: 1.35, family: "dragon" },
  { name: "メタルスライム", color: "#cbd5e1", hp: 12, atk: 8, def: 60, exp: 900, gold: 80, icon: "💎", size: 0.62, family: "metal_slime", metal: true },
];

export const ITEM_TYPES = [
  { name: "ポーション", icon: "🧪", type: "consume", effect: { hp: 50 }, price: 50 },
  { name: "エーテル", icon: "💧", type: "consume", effect: { mp: 40 }, price: 60 },
  { name: "万能薬", icon: "⚗️", type: "consume", effect: { hp: 150, mp: 80 }, price: 200 },
];

export const WEAPON_TYPES = [
  { name: "木の剣", icon: "🗡️", type: "weapon", atk: 3, price: 120, rarity: "common" },
  { name: "鉄の剣", icon: "⚔️", type: "weapon", atk: 8, price: 350, rarity: "rare" },
  { name: "魔法の杖", icon: "🔮", type: "weapon", atk: 6, price: 380, rarity: "rare", classReq: "mage" },
  { name: "狩人の弓", icon: "🏹", type: "weapon", atk: 7, price: 360, rarity: "rare", classReq: "archer" },
  { name: "盗賊の短剣", icon: "🗡️", type: "weapon", atk: 5, price: 280, rarity: "rare", classReq: "rogue" },
  { name: "竜殺し", icon: "🐉", type: "weapon", atk: 20, price: 1600, rarity: "legendary", classReq: "warrior" },
];


