import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

// ============================================================
// Eternal Quest — v3.2 FULL (Single-file, copy-paste)
// - 60fps維持（requestAnimationFrame）
// - Canvas自動スケール（CSS）
// - 右UIスクロール（ショップ見切れ防止）
// - 町レイアウト/雑貨屋壁と入口修正（道路側に入口）
// - プレイヤースキン：向き＋歩行アニメ（簡易ピクセルスプライト）
// - ミニマップ
// - 足音：草/道/ダンジョンをノイズで表現（WebAudio）
// - 通常攻撃/スキル/アイテム/ショップ/ダンジョン遷移
//
// ✅ 使い方（初心者向け）
// 1) src/App.jsx を開く
// 2) 中身を全部消して、このコードを全部貼る
// 3) 保存 → 起動（npm run dev）
// ============================================================

// ====== constants ======
const BASIC_ATTACK_CD_MS_FIX60 = 320; // FIX60: tune normal attack cooldown here (ms)
const SAVE_KEY = "eternalQuestSaveV1";
const MAX_DUNGEON_FLOORS = 5;
const DOWNED_GRACE_MS = 12000;
const TILE = 40;
const COLS = 30;
const ROWS = 22;
const VIEW_COLS = 16;
const VIEW_ROWS = 13;
const BASE_W = VIEW_COLS * TILE;
const BASE_H = VIEW_ROWS * TILE;
const PANEL_W = 320;

const DIR = { UP: 0, RIGHT: 1, DOWN: 2, LEFT: 3 };

const TILE_TYPES = {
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

const TILE_COLORS = {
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

const PASS_BLOCK = new Set([TILE_TYPES.WATER, TILE_TYPES.MOUNTAIN, TILE_TYPES.WALL, TILE_TYPES.DUNGEON_WALL]);

const CLASSES = {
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

const MONSTER_TYPES = [
  { name: "スライム", color: "#4ade80", hp: 30, atk: 6, def: 2, exp: 15, gold: 8, icon: "🟢", size: 0.75, family: "slime" },
  { name: "ゴブリン", color: "#86efac", hp: 50, atk: 12, def: 5, exp: 30, gold: 15, icon: "👺", size: 0.9, family: "goblin" },
  { name: "スケルトン", color: "#e2e8f0", hp: 70, atk: 18, def: 8, exp: 55, gold: 25, icon: "💀", size: 0.95, family: "skeleton" },
  { name: "オーガ", color: "#f97316", hp: 120, atk: 28, def: 15, exp: 110, gold: 50, icon: "👹", size: 1.15, family: "ogre" },
  { name: "ドラゴン", color: "#ef4444", hp: 300, atk: 55, def: 30, exp: 500, gold: 200, icon: "🐉", size: 1.35, family: "dragon" },
  { name: "メタルスライム", color: "#cbd5e1", hp: 12, atk: 8, def: 60, exp: 900, gold: 80, icon: "💎", size: 0.62, family: "metal_slime", metal: true },
];

const ITEM_TYPES = [
  { name: "ポーション", icon: "🧪", type: "consume", effect: { hp: 50 }, price: 50 },
  { name: "エーテル", icon: "💧", type: "consume", effect: { mp: 40 }, price: 60 },
  { name: "万能薬", icon: "⚗️", type: "consume", effect: { hp: 150, mp: 80 }, price: 200 },
];

const WEAPON_TYPES = [
  { name: "木の剣", icon: "🗡️", type: "weapon", atk: 3, price: 120, rarity: "common" },
  { name: "鉄の剣", icon: "⚔️", type: "weapon", atk: 8, price: 350, rarity: "rare" },
  { name: "魔法の杖", icon: "🔮", type: "weapon", atk: 6, price: 380, rarity: "rare", classReq: "mage" },
  { name: "狩人の弓", icon: "🏹", type: "weapon", atk: 7, price: 360, rarity: "rare", classReq: "archer" },
  { name: "盗賊の短剣", icon: "🗡️", type: "weapon", atk: 5, price: 280, rarity: "rare", classReq: "rogue" },
  { name: "竜殺し", icon: "🐉", type: "weapon", atk: 20, price: 1600, rarity: "legendary", classReq: "warrior" },
];


// ===== helpers =====
let _uid = 0;
const uid = () => ++_uid;
const randInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

function tileAt(map, x, y) {
  const c = Math.floor(x / TILE);
  const r = Math.floor(y / TILE);
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return { valid: false, t: -1, c, r };
  return { valid: true, t: map[r][c], c, r };
}
function isPassableTile(t) { return !PASS_BLOCK.has(t); }
function isProjectilePassableFix47(t) {
  // Player movement cannot pass water, but projectiles should fly over river/water.
  const waterByNumber = t === 1;
  const waterByEnum = (typeof TILE_TYPES !== "undefined" && TILE_TYPES && t === TILE_TYPES.WATER);
  return isPassableTile(t) || waterByNumber || waterByEnum;
}

function dirVec(dir) {
  if (dir === DIR.UP) return { x: 0, y: -1 };
  if (dir === DIR.RIGHT) return { x: 1, y: 0 };
  if (dir === DIR.DOWN) return { x: 0, y: 1 };
  return { x: -1, y: 0 };
}
function tileColor(tt, r, c) {
  const arr = TILE_COLORS[tt] || ["#000"];
  return arr[(r * 7 + c * 13) % arr.length];
}

// ===== maps =====
function generateFieldMap() {
  const map = Array.from({ length: ROWS }, () => Array(COLS).fill(TILE_TYPES.GRASS));

  // river
  for (let r = 0; r < ROWS; r++) { map[r][8] = TILE_TYPES.WATER; map[r][9] = TILE_TYPES.WATER; }
  // mountains
  for (let c = 20; c < 26; c++) for (let r = 2; r < 10; r++) map[r][c] = TILE_TYPES.MOUNTAIN;
  // forest
  for (let c = 2; c < 7; c++) for (let r = 12; r < 18; r++) map[r][c] = TILE_TYPES.FOREST;
  // sand
  for (let c = 12; c < 18; c++) for (let r = 16; r < 22; r++) map[r][c] = TILE_TYPES.SAND;

  // roads
  for (let c = 0; c < COLS; c++) map[10][c] = TILE_TYPES.ROAD;
  for (let r = 0; r < ROWS; r++) map[r][14] = TILE_TYPES.ROAD;

  // town expanded
  for (let c = 10; c <= 17; c++) for (let r = 6; r <= 13; r++) map[r][c] = TILE_TYPES.TOWN;
  // plaza
  for (let c = 12; c <= 15; c++) for (let r = 9; r <= 11; r++) map[r][c] = TILE_TYPES.ROAD;

  // shop building (door on south)
  const sx0 = 12, sx1 = 15, sy0 = 7, sy1 = 10;
  for (let r = sy0; r <= sy1; r++) for (let c = sx0; c <= sx1; c++) {
    const border = r === sy0 || r === sy1 || c === sx0 || c === sx1;
    map[r][c] = border ? TILE_TYPES.WALL : TILE_TYPES.FLOOR;
  }
  const doorC = Math.floor((sx0 + sx1) / 2);
  map[sy1][doorC] = TILE_TYPES.DOOR;
  map[sy1 + 1][doorC] = TILE_TYPES.ROAD;

  // dungeon entrance
  map[18][24] = TILE_TYPES.DUNGEON_ENTRANCE;
  map[19][24] = TILE_TYPES.DUNGEON_ENTRANCE;
  return map;
}

function generateDungeonMap(seed = uid()) {
  let s = seed;
  const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const map = Array.from({ length: ROWS }, () => Array(COLS).fill(TILE_TYPES.DUNGEON_WALL));
  const rooms = [];
  for (let i = 0; i < 7; i++) {
    const w = 4 + Math.floor(rnd() * 6);
    const h = 4 + Math.floor(rnd() * 5);
    const x = 1 + Math.floor(rnd() * (COLS - w - 2));
    const y = 1 + Math.floor(rnd() * (ROWS - h - 2));
    rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
    for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++) map[r][c] = TILE_TYPES.DUNGEON_FLOOR;
  }
  rooms.sort((a, b) => a.cx - b.cx);
  for (let i = 0; i < rooms.length - 1; i++) {
    const a = rooms[i], b = rooms[i + 1];
    const y = a.cy;
    for (let c = Math.min(a.cx, b.cx); c <= Math.max(a.cx, b.cx); c++) map[y][c] = TILE_TYPES.DUNGEON_FLOOR;
    const x = b.cx;
    for (let r = Math.min(a.cy, b.cy); r <= Math.max(a.cy, b.cy); r++) map[r][x] = TILE_TYPES.DUNGEON_FLOOR;
  }
  const entry = rooms[0] || { cx: 2, cy: 2 };
  const boss = rooms[rooms.length - 1] || { cx: COLS - 3, cy: ROWS - 3 };
  map[entry.cy][entry.cx] = TILE_TYPES.STAIRS_UP;
  map[boss.cy][boss.cx] = TILE_TYPES.STAIRS_DOWN;
  return { map, entry: { x: entry.cx, y: entry.cy }, exit: { x: boss.cx, y: boss.cy } };
}

function spawnMonsters(map, mode = "field", floor = 1) {
  const monsters = [];
  const count = mode === "dungeon" ? 14 + floor * 3 : 22;
  const normalPool = mode === "dungeon" ? MONSTER_TYPES.slice(0, 4) : MONSTER_TYPES.slice(0, 5);
  const metal = MONSTER_TYPES[5];
  for (let i = 0; i < count; i++) {
    const metalChance = mode === "dungeon" ? 0.05 + floor * 0.015 : 0.035;
    const t = Math.random() < metalChance ? metal : normalPool[randInt(0, normalPool.length - 1)];
    let rx = 0, ry = 0;
    for (let k = 0; k < 240; k++) {
      rx = randInt(0, COLS - 1);
      ry = randInt(0, ROWS - 1);
      const tile = map[ry][rx];
      const ok = mode === "dungeon" ? tile === TILE_TYPES.DUNGEON_FLOOR : isPassableTile(tile) && tile !== TILE_TYPES.TOWN;
      if (ok) break;
    }
    const lv = mode === "dungeon" ? randInt(2 + floor * 2, 6 + floor * 3) : randInt(1, 6);
    const hpScale = t.metal ? 1 : 1 + lv * 0.12;
    monsters.push({
      id: uid(),
      ...t,
      level: lv,
      maxHp: Math.round(t.hp * hpScale),
      hp: Math.round(t.hp * hpScale),
      atk: Math.round(t.atk * (1 + lv * 0.08)),
      def: Math.round(t.def * (t.metal ? 1 : 1 + lv * 0.06)),
      exp: Math.round(t.exp * (t.metal ? 1 + floor * 0.35 : 1 + (mode === "dungeon" ? floor * 0.12 : 0))),
      gold: Math.round(t.gold * (1 + (mode === "dungeon" ? floor * 0.10 : 0))),
      x: rx * TILE + TILE / 2,
      y: ry * TILE + TILE / 2,
      tx: rx * TILE + TILE / 2,
      ty: ry * TILE + TILE / 2,
      moveTimer: randInt(40, 140),
      alive: true,
      hurt: 0,
      slow: 0,
      dot: 0,
    });
  }
  return monsters;
}


function randomChestReward() {
  const roll = Math.random();
  if (roll < 0.45) return { kind: "item", item: { ...ITEM_TYPES[0], qty: 1 } };
  if (roll < 0.75) return { kind: "item", item: { ...ITEM_TYPES[1], qty: 1 } };
  if (roll < 0.90) return { kind: "item", item: { ...ITEM_TYPES[2], qty: 1 } };
  return { kind: "gold", gold: randInt(25, 120) };
}

function spawnChests(map, count = 6) {
  const chests = [];
  for (let i = 0; i < count; i++) {
    let rx = 1, ry = 1;
    for (let k = 0; k < 300; k++) {
      rx = randInt(1, COLS - 2);
      ry = randInt(1, ROWS - 2);
      const t = map[ry][rx];
      if (t === TILE_TYPES.GRASS || t === TILE_TYPES.SAND || t === TILE_TYPES.FOREST || t === TILE_TYPES.DUNGEON_FLOOR) break;
    }
    chests.push({ id: uid(), x: rx * TILE + TILE / 2, y: ry * TILE + TILE / 2, opened: false, reward: randomChestReward() });
  }
  return chests;
}

function createDungeonFloor(floor = 1) {
  const dg = generateDungeonMap(uid() + floor * 9973);
  return {
    floor,
    map: dg.map,
    entry: dg.entry,
    exit: dg.exit,
    monsters: spawnMonsters(dg.map, "dungeon", floor),
    chests: spawnChests(dg.map, 5 + floor),
  };
}

function spawnNPCPlayers() {
  const names = ["勇者アキラ", "魔法少女ミサキ", "鋼の剣士リュウ", "聖騎士ユイ", "暗黒騎士ケン"];
  const keys = Object.keys(CLASSES);
  return names.map((name, i) => {
    const cls = keys[i % keys.length];
    const base = CLASSES[cls];
    return {
      id: uid(), name, class: cls,
      x: randInt(10, 20) * TILE + TILE / 2,
      y: randInt(5, 15) * TILE + TILE / 2,
      level: randInt(3, 15),
      hp: base.hp,
      maxHp: base.hp,
      dead: false,
      moveTimer: randInt(30, 120),
      dir: randInt(0, 3),
      animFrame: 0,
      animTimer: 0,
    };
  });
}

// ===== sound =====
function createSfxEngine() {
  let ctx = null;
  const ensure = async () => {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") await ctx.resume();
    return ctx;
  };

  const beep = async (freq, dur = 0.08, type = "sine", vol = 0.08) => {
    const c = await ensure();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = vol;
    o.connect(g);
    g.connect(c.destination);
    const now = c.currentTime;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.start(now);
    o.stop(now + dur);
  };

  const noiseBurst = async ({ dur = 0.06, vol = 0.05, band = 1400, type = "bandpass" } = {}) => {
    const c = await ensure();
    const size = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, size, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size);

    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = band;
    filter.Q.value = 0.9;

    const g = c.createGain();
    const now = c.currentTime;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start(now);
    src.stop(now + dur);
  };

  const play = async (name) => {
    if (name === "hit") { await beep(220, 0.05, "square", 0.06); await beep(160, 0.06, "square", 0.05); }
    else if (name === "skill") { await beep(520, 0.07, "sawtooth", 0.06); await beep(680, 0.09, "sawtooth", 0.05); }
    else if (name === "level") { await beep(523, 0.06, "triangle", 0.06); await beep(659, 0.06, "triangle", 0.06); await beep(784, 0.08, "triangle", 0.06); }
    else if (name === "open") { await beep(392, 0.05, "triangle", 0.05); await beep(523, 0.06, "triangle", 0.05); }
    else if (name === "dead") { await beep(196, 0.12, "sine", 0.06); await beep(146, 0.15, "sine", 0.05); }
    else if (name === "coin") { await beep(880, 0.04, "square", 0.04); await beep(1320, 0.05, "square", 0.035); }
    else if (name === "step_grass") await noiseBurst({ dur: 0.055, vol: 0.05, band: 1400, type: "bandpass" });
    else if (name === "step_road") await noiseBurst({ dur: 0.06, vol: 0.05, band: 900, type: "bandpass" });
    else if (name === "step_dungeon") await noiseBurst({ dur: 0.07, vol: 0.055, band: 650, type: "lowpass" });
  };

  return { ensure, play };
}

// ===== sprite (12x12 px) =====
function drawPixel(ctx, x, y, s, color) { ctx.fillStyle = color; ctx.fillRect(x, y, s, s); }
function classPalette(clsKey) {
  const base = CLASSES[clsKey] || CLASSES.warrior;
  const hair = clsKey === "mage" ? "#1f1147" : clsKey === "archer" ? "#0f2f14" : clsKey === "healer" ? "#4a3a10" : clsKey === "rogue" ? "#0b3440" : "#3b1d0c";
  const acc = clsKey === "mage" ? "#c4b5fd" : clsKey === "archer" ? "#bbf7d0" : clsKey === "healer" ? "#fde68a" : clsKey === "rogue" ? "#67e8f9" : "#fbbf24";
  return { skin: "#f2d6c7", hair, cloth: base.color, dark: "#0f172a", acc };
}
function drawSprite12(ctx, x, y, px, dir, frame, pal) {
  const ox = x - (12 * px) / 2;
  const oy = y - (12 * px) / 2;
  const step = frame % 2 === 0 ? 0 : 1;

  for (let r = 1; r <= 4; r++) for (let c = 4; c <= 7; c++) drawPixel(ctx, ox + c * px, oy + r * px, px, pal.skin);
  for (let c = 3; c <= 8; c++) drawPixel(ctx, ox + c * px, oy + 0 * px, px, pal.hair);
  for (let c = 3; c <= 8; c++) drawPixel(ctx, ox + c * px, oy + 1 * px, px, pal.hair);
  for (let r = 5; r <= 8; r++) for (let c = 3; c <= 8; c++) drawPixel(ctx, ox + c * px, oy + r * px, px, pal.cloth);

  if (dir === DIR.UP) { drawPixel(ctx, ox + 2 * px, oy + 6 * px, px, pal.cloth); drawPixel(ctx, ox + 9 * px, oy + 6 * px, px, pal.cloth); }
  else if (dir === DIR.DOWN) { drawPixel(ctx, ox + 2 * px, oy + 7 * px, px, pal.cloth); drawPixel(ctx, ox + 9 * px, oy + 7 * px, px, pal.cloth); }
  else if (dir === DIR.LEFT) { drawPixel(ctx, ox + 2 * px, oy + 6 * px, px, pal.cloth); drawPixel(ctx, ox + 2 * px, oy + 7 * px, px, pal.cloth); }
  else { drawPixel(ctx, ox + 9 * px, oy + 6 * px, px, pal.cloth); drawPixel(ctx, ox + 9 * px, oy + 7 * px, px, pal.cloth); }

  drawPixel(ctx, ox + (4 + step) * px, oy + 9 * px, px, pal.dark);
  drawPixel(ctx, ox + (4 + step) * px, oy + 10 * px, px, pal.dark);
  drawPixel(ctx, ox + (7 - step) * px, oy + 9 * px, px, pal.dark);
  drawPixel(ctx, ox + (7 - step) * px, oy + 10 * px, px, pal.dark);

  if (dir === DIR.DOWN) { drawPixel(ctx, ox + 5 * px, oy + 3 * px, px, "#111827"); drawPixel(ctx, ox + 6 * px, oy + 3 * px, px, "#111827"); }
  else if (dir === DIR.LEFT) drawPixel(ctx, ox + 4 * px, oy + 3 * px, px, "#111827");
  else if (dir === DIR.RIGHT) drawPixel(ctx, ox + 7 * px, oy + 3 * px, px, "#111827");

  if (dir === DIR.UP) drawPixel(ctx, ox + 6 * px, oy + 5 * px, px, pal.acc);
  if (dir === DIR.DOWN) drawPixel(ctx, ox + 6 * px, oy + 8 * px, px, pal.acc);
  if (dir === DIR.LEFT) drawPixel(ctx, ox + 3 * px, oy + 7 * px, px, pal.acc);
  if (dir === DIR.RIGHT) drawPixel(ctx, ox + 8 * px, oy + 7 * px, px, pal.acc);
}

// ============================================================
// APP
// ============================================================
export default function App() {
  return <MMO />;
}

function MMO() {
  const canvasRef = useRef(null);
  const miniRef = useRef(null);
  const panelRef = useRef(null);
  const animRef = useRef(null);
  const keysRef = useRef({});
  const stateRef = useRef(null);
  const sfxRef = useRef(null);
  const audioUnlockedRef = useRef(false);
  const footstepRef = useRef({ last: 0 });
  // ONLINE_SYNC_REFS
  const onlineIdRef = useRef("p_" + Math.random().toString(36).slice(2));
  const wsRef = useRef(null);
  const remotePlayersRef = useRef({});
  const [onlineStatus, setOnlineStatus] = useState('offline');

  const [screen, setScreen] = useState("title");
  const [playerName, setPlayerName] = useState("勇者");
  const [nameDraft, setNameDraft] = useState("勇者");
  const [selectedClass, setSelectedClass] = useState(null);
  const [ui, setUi] = useState(null);
  const [savedGame, setSavedGame] = useState(() => loadSavedGame());
  const [chatInput, setChatInput] = useState("");
  const [mute, setMute] = useState(false);

  const classKeys = useMemo(() => Object.keys(CLASSES), []);
  const [view, setView] = useState(() => ({ scale: 1, dpr: Math.min(2, window.devicePixelRatio || 1) }));

  // FORCE_RESIZE_ON_GAME: 繧ｲ繝ｼ繝逕ｻ髱｢縺ｫ蜈･縺｣縺溽椪髢薙↓蜀崎ｨ育ｮ暦ｼ亥・蝗槭□縺代ョ繧ｫ縺・撫鬘後・遒ｺ螳溷ｯｾ遲厄ｼ・
  useEffect(() => {
    if (screen !== "game") return;
    const fire = () => window.dispatchEvent(new Event("resize"));
    const t1 = setTimeout(fire, 0);
    const t2 = setTimeout(fire, 120);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [screen]);

  useEffect(() => {
    const onResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const panelW = panelRef.current?.getBoundingClientRect().width || PANEL_W;
      const availW = Math.max(320, vw - panelW - 24);
      const availH = vh;
      const scale = clamp(Math.min(availW / BASE_W, availH / BASE_H), 0.75, 2.2);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      setView({ scale, dpr });
      const cv = canvasRef.current;
      if (cv) {
        cv.width = Math.floor(BASE_W * dpr);
        cv.height = Math.floor(BASE_H * dpr);
      }
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const initGame = useCallback(
    (cls, saved = null) => {
      const base = CLASSES[cls];
      const fieldMap = generateFieldMap();
      const skills = base.skills.map((sk) => ({ ...sk, cd: 0, maxCd: sk.cd }));
      const savedPlayer = saved?.player || null;
      const savedWeaponAtk = savedPlayer?.weapon?.atk || 0;
      const loadMaxHp = Math.max(savedPlayer?.maxHp ?? base.hp, base.hp);
      const loadMaxMp = Math.max(savedPlayer?.maxMp ?? base.mp, base.mp);
      const loadAtk = Math.max(savedPlayer?.atk ?? (base.atk + savedWeaponAtk), base.atk + savedWeaponAtk);
      const loadDef = Math.max(savedPlayer?.def ?? base.def, base.def);
      const loadSpd = Math.max(savedPlayer?.spd ?? base.spd, base.spd);

      stateRef.current = {
        mode: "field",
        field: { map: fieldMap, monsters: spawnMonsters(fieldMap, "field"), chests: spawnChests(fieldMap, 5) },
        dungeon: null,
        dungeonFloors: [],
        dungeonLevel: 0,
        map: fieldMap,
        monsters: [],
        otherPlayers: [],
        projectiles: [],
        particles: [],
        floatingTexts: [],
        chat: [{ from: "システム", text: "ゲームへようこそ！" }],
        camera: { x: 0, y: 0 },
        tick: 0,
        lastPortal: 0,
        player: {
          name: saved?.playerName || playerName,
          class: cls,
          color: base.color,
          icon: base.icon,
          x: 13 * TILE + TILE / 2,
          y: 10 * TILE + TILE / 2,
          hp: savedPlayer ? clamp(savedPlayer.hp ?? loadMaxHp, 1, loadMaxHp) : base.hp,
          maxHp: loadMaxHp,
          mp: savedPlayer ? clamp(savedPlayer.mp ?? loadMaxMp, 0, loadMaxMp) : base.mp,
          maxMp: loadMaxMp,
          atk: loadAtk,
          def: loadDef,
          spd: loadSpd,
          level: savedPlayer?.level ?? 1,
          exp: savedPlayer?.exp ?? 0,
          expToNext: savedPlayer?.expToNext ?? 100,
          gold: savedPlayer?.gold ?? 150,
          buffs: { defUp: 0, critUp: 0, evade: 0, regen: 0, holyPower: 0 },
          skills,
          dir: DIR.DOWN,
          animFrame: 0,
          animTimer: 0,
          invincible: 0,
          dead: false,
          inTown: false,
          inShop: false,
          weapon: savedPlayer?.weapon ? { ...savedPlayer.weapon } : null,
        },
        inventory: saved?.inventory?.length ? saved.inventory.map((it) => ({ ...it })) : [{ ...ITEM_TYPES[0], qty: 3 }, { ...ITEM_TYPES[1], qty: 2 }],
      };

      stateRef.current.monsters = stateRef.current.field.monsters;
      stateRef.current.chests = stateRef.current.field.chests || [];
      if (!sfxRef.current) sfxRef.current = createSfxEngine();
      footstepRef.current.last = 0;
      setUi(null);
    },
    [playerName]
  );

  // input
  useEffect(() => {
    if (screen !== "game") return;
    const down = async (e) => {
      keysRef.current[e.key] = true;
      if (!mute && sfxRef.current && !audioUnlockedRef.current) {
        audioUnlockedRef.current = true;
        try { await sfxRef.current.ensure(); } catch {}
      }
      if (["1", "2", "3", "4"].includes(e.key)) useSkill(parseInt(e.key, 10) - 1);
      if (e.key === " ") basicAttack();
      if ([" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) e.preventDefault();
    };
    const up = (e) => { keysRef.current[e.key] = false; };
    window.addEventListener("keydown", down, { passive: false });
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [screen, mute]);


  function playerSyncPayload(type = "update") {
    const st = stateRef.current;
    if (!st?.player) return null;
    const p = st.player;
    return {
      type,
      id: onlineIdRef.current,
      name: p.name,
      class: p.class,
      x: p.x,
      y: p.y,
      dir: p.dir,
      level: p.level,
      hp: p.hp,
      maxHp: p.maxHp,
      dead: !!p.dead,
      dungeonLevel: st.mode === "dungeon" ? st.dungeonLevel || 1 : 0,
      animFrame: p.animFrame,
      mode: st.mode,
    };
  }

  function applyPlayerName(nextName = nameDraft) {
    const next = String(nextName || "").trim().slice(0, 16) || "勇者";
    setPlayerName(next);
    setNameDraft(next);
    const st = stateRef.current;
    if (st?.player) {
      st.player.name = next;
      saveGameSnapshot(st);
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        const payload = playerSyncPayload("update");
        if (payload) wsRef.current.send(JSON.stringify(payload));
      }
      spawnFloatingText(st, st.player.x, st.player.y - 52, "名前変更", "#93c5fd");
    }
  }


  // ONLINE_SYNC_EFFECT_V2
  useEffect(() => {
    if (screen !== "game") return;
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const url = proto + "://" + window.location.host + "/ws";
    const ws = new WebSocket(url);
    wsRef.current = ws;
    setOnlineStatus("connecting");

    const sendHello = () => {
      if (ws.readyState !== WebSocket.OPEN) return;
      const payload = playerSyncPayload("hello");
      if (payload) ws.send(JSON.stringify(payload));
    };

    ws.onopen = () => { setOnlineStatus("online"); sendHello(); };
    ws.onerror = () => setOnlineStatus("error");
    ws.onclose = () => { if (wsRef.current === ws) wsRef.current = null; setOnlineStatus("offline"); };
    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      const st = stateRef.current;
      if ((msg.type === "welcome" || msg.type === "state") && Array.isArray(msg.players)) {
        const next = {};
        msg.players.forEach((pl) => { if (pl.id !== onlineIdRef.current) next[pl.id] = normalizeRemotePlayerFix21(pl); });
        remotePlayersRef.current = next;
      }
      if (msg.type === "player" && msg.player && msg.player.id !== onlineIdRef.current) {
        remotePlayersRef.current = { ...remotePlayersRef.current, [msg.player.id]: normalizeRemotePlayerFix21(msg.player) };
      }
      if (msg.type === "leave" && msg.id) {
        const next = { ...remotePlayersRef.current };
        delete next[msg.id];
        remotePlayersRef.current = next;
      }

      // ONLINE_MONSTER_CHEST_RECEIVE_V1
      if (msg.type === "monsterState" && msg.monster && st) {
        const mm = st.monsters?.find((x) => String(x.id) === String(msg.monster.id));
        if (mm) {
          mm.hp = msg.monster.hp;
          mm.alive = msg.monster.alive;
          if (typeof msg.monster.x === "number") mm.x = msg.monster.x;
          if (typeof msg.monster.y === "number") mm.y = msg.monster.y;
          mm.hurt = 8;
        }
      }
      if (msg.type === "chestOpen" && msg.chestId && st?.chests) {
        const cc = st.chests.find((x) => String(x.id) === String(msg.chestId));
        if (cc) cc.opened = true;
      }
      if (msg.type === "welcome" && st) {
        if (Array.isArray(msg.monsters)) msg.monsters.forEach((ms) => {
          const mm = st.monsters?.find((x) => String(x.id) === String(ms.id));
          if (mm) { mm.hp = ms.hp; mm.alive = ms.alive; }
        });
        if (Array.isArray(msg.chests) && st.chests) msg.chests.forEach((cs) => {
          const cc = st.chests.find((x) => String(x.id) === String(cs.id));
          if (cc) cc.opened = !!cs.opened;
        });
      }
      if (msg.type === "state" && st) {
        if (Array.isArray(msg.monsters)) msg.monsters.forEach((ms) => {
          const mm = st.monsters?.find((x) => String(x.id) === String(ms.id));
          if (mm) { mm.hp = ms.hp; mm.alive = ms.alive; }
        });
        if (Array.isArray(msg.chests) && st.chests) msg.chests.forEach((cs) => {
          const cc = st.chests.find((x) => String(x.id) === String(cs.id));
          if (cc) cc.opened = !!cs.opened;
        });
      }

      // SERVER_AUTHORITATIVE_WORLD_RECEIVE
      if ((msg.type === "welcome" || msg.type === "state") && st) applyServerWorld(msg);
      if (msg.type === "monsterState" && msg.monster && st) { const mm = st.monsters?.find((x) => String(x.id) === String(msg.monster.id)); if (mm) { mm.hp = msg.monster.hp; mm.alive = msg.monster.alive; mm.x = msg.monster.x; mm.y = msg.monster.y; mm.hurt = 10; mm._lastHp = msg.monster.hp; } }
      if (msg.type === "itemDrop" && st) {
        // FIX28_ITEM_DROP_RECEIVE
        const item = ITEM_TYPES[msg.itemIndex || 0] || ITEM_TYPES[0];
        if (typeof addInventoryItemFix22 === "function") addInventoryItemFix22(st, item, msg.qty || 1);
        else {
          const ex = st.inventory.find((i) => i.name === item.name);
          if (ex) ex.qty += msg.qty || 1; else st.inventory.push({ ...item, qty: msg.qty || 1 });
        }
        spawnFloatingText(st, st.player.x, st.player.y - 70, item.name + " DROP", "#4ade80");
      }
      if (msg.type === "spawnWarning" && st) {
        st.spawnWarnings = st.spawnWarnings || [];
        st.spawnWarnings.push({ id: msg.id, x: msg.x, y: msg.y, until: Date.now() + (msg.ms || 3000) });
      }
if (msg.type === "chestOpen" && msg.chestId && st?.chests) { const cc = st.chests.find((x) => String(x.id) === String(msg.chestId)); if (cc) cc.opened = true; }

      // SERVER_WORLD_RECEIVE_V2
      if ((msg.type === "welcome" || msg.type === "state") && st) applyServerWorld(msg);
      if (msg.type === "monsterState" && msg.monster && st) { const mm = st.monsters?.find((x) => String(x.id) === String(msg.monster.id)); if (mm) { const old = mm.hp; mm.hp = msg.monster.hp; mm.alive = msg.monster.alive; mm.x = msg.monster.x; mm.y = msg.monster.y; mm.tx = msg.monster.x; mm.ty = msg.monster.y; mm.hurt = 12; mm._lastHp = msg.monster.hp; if (typeof msg.dmg === "number" && msg.dmg > 0) spawnFloatingText(st, mm.x, mm.y - 24, "-" + msg.dmg, "#e2e8f0"); else if (old > mm.hp) spawnFloatingText(st, mm.x, mm.y - 24, "-" + Math.round(old - mm.hp), "#e2e8f0"); } }
if (msg.type === "chestOpen" && msg.chestId && st?.chests) { const cc = st.chests.find((x) => String(x.id) === String(msg.chestId)); if (cc) cc.opened = true; }

      // SERVER_WORLD_RECEIVE_V3
      if ((msg.type === "welcome" || msg.type === "state") && st) applyServerWorld(msg);
      if (msg.type === "monsterState" && msg.monster && st && st.mode === "field") { const mm = st.monsters?.find((x)=>String(x.id)===String(msg.monster.id)); if (mm) { const old=mm.hp; mm.hp=msg.monster.hp; mm.alive=msg.monster.alive; mm.x=msg.monster.x; mm.y=msg.monster.y; mm.tx=msg.monster.x; mm.ty=msg.monster.y; mm.hurt=12; mm._lastHp=msg.monster.hp; const dd=typeof msg.dmg==="number"?msg.dmg:Math.max(0,Math.round(old-mm.hp)); if(dd>0) { spawnFloatingText(st,mm.x,mm.y-24,"-"+dd,"#e2e8f0"); spawnParticles(st, mm.x, mm.y, "#e2e8f0", 10); } /* FIX28_SYNC_HIT_PARTICLES */ } }
if (msg.type === "chestOpen" && msg.chestId && st?.field?.chests) { const cc=st.field.chests.find((x)=>String(x.id)===String(msg.chestId)); if(cc) cc.opened=true; if(st.mode==="field"&&st.chests) { const c2=st.chests.find((x)=>String(x.id)===String(msg.chestId)); if(c2)c2.opened=true; } }

      // SERVER_WORLD_RECEIVE_FIX19
      if ((msg.type === "welcome" || msg.type === "state") && st) applyServerWorld(msg);
      if (msg.type === "monsterState" && msg.monster && st) { const mm = st.monsters?.find(x=>String(x.id)===String(msg.monster.id)); if (mm) { const old=mm.hp; mm.hp=msg.monster.hp; mm.alive=msg.monster.alive; mm.x=msg.monster.x; mm.y=msg.monster.y; mm.tx=msg.monster.x; mm.ty=msg.monster.y; mm.hurt=12; mm._lastHp=msg.monster.hp; const dd=typeof msg.dmg==="number"?msg.dmg:Math.max(0,Math.round(old-mm.hp)); if(dd>0) { spawnFloatingText(st,mm.x,mm.y-24,"-"+dd,"#e2e8f0"); spawnParticles(st, mm.x, mm.y, "#e2e8f0", 10); } /* FIX28_SYNC_HIT_PARTICLES */ } }
      if (msg.type === "playerDamage" && st) { const p=st.player; if (p.dead) return; const dmg=msg.dmg||1; p.hp=Math.max(0,p.hp-dmg); p.invincible=45; spawnFloatingText(st,p.x,p.y-22,"-"+dmg,"#ef4444"); spawnParticles(st,p.x,p.y,"#ef4444",6); if(p.hp<=0&&!p.dead) knockDownPlayer(st); }
if (msg.type === "chestOpen" && msg.chestId && st?.chests) { const cc=st.chests.find(x=>String(x.id)===String(msg.chestId)); if(cc) cc.opened=true; }

      // FIX30_FX_RECEIVE
      if (msg.type === "attackFx" && st) {
        if ((msg.mode || "field") === (st.mode || "field") && msg.id !== onlineIdRef.current) {
          if (typeof msg.x === "number" && typeof msg.y === "number") spawnParticles(st, msg.x, msg.y, msg.color || "#e2e8f0", Math.max(8, Math.floor((msg.count || 12) * 0.6)));
          if (typeof msg.tx === "number" && typeof msg.ty === "number") spawnParticles(st, msg.tx, msg.ty, msg.color || "#e2e8f0", msg.count || 14);
        }
      }
      if (msg.type === "playerHitFx" && st) {
        if ((msg.mode || "field") === (st.mode || "field") && msg.id !== onlineIdRef.current) {
          const op = remotePlayersRef.current?.[msg.id];
          const x = typeof msg.x === "number" ? msg.x : op?.x;
          const y = typeof msg.y === "number" ? msg.y : op?.y;
          if (typeof x === "number" && typeof y === "number") {
            spawnParticles(st, x, y, "#ef4444", 9);
            if (msg.dmg) spawnFloatingText(st, x, y - 22, "-" + msg.dmg, "#ef4444");
          }
        }
      }


      // FIX42_SKILL_PROJECTILE_RECEIVE
      if (msg.type === "skillProjectile" && st) {
        if ((msg.mode || "field") === (st.mode || "field") && msg.id !== onlineIdRef.current) {
          st.remoteProjectiles = st.remoteProjectiles || [];
          st.remoteProjectiles.push({
            id: "rp_" + Date.now() + "_" + Math.random(),
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 0,
            vx: Number(msg.vx) || 0,
            vy: Number(msg.vy) || 0,
            color: msg.color || "#fbbf24",
            life: Math.min(90, Number(msg.life) || 60),
            maxLife: Math.min(90, Number(msg.life) || 60),
            size: Math.max(3, Math.min(10, Number(msg.size) || 5)),
            alpha: 1,
            kind: msg.kind || "projectile",
          });
        }
      }

      // FIX46_PARTICLE_FX_RECEIVE
      if (msg.type === "particleFx" && st) {
        if ((msg.mode || "field") === (st.mode || "field") && msg.id !== onlineIdRef.current) {
          if (typeof msg.x === "number" && typeof msg.y === "number") {
            spawnParticles(st, msg.x, msg.y, msg.color || "#fbbf24", Math.max(1, Math.min(30, Number(msg.count) || 10)));
          }
        }
      }

      if (msg.type === "supportSkill" && st) {
        receiveSupportSkill(msg);
      }

      // FIX57_REWARD_CHEST_SINGLE_HANDLER
      if (msg.type === "reward" && st) {
        applyRewardFix57(st, msg);
      }
      if (msg.type === "chestReward" && st) {
        applyChestRewardFix57(st, msg);
      }
      if (msg.type === "chat" && st) {
        st.chat.push({ from: msg.from || "Player", text: msg.text || "" });
        if (st.chat.length > 30) st.chat.shift();
      }
    };
    return () => { try { ws.close(); } catch {} if (wsRef.current === ws) wsRef.current = null; };
  }, [screen]);

  // loop 60fps
  useEffect(() => {
    if (screen !== "game" || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    const loop = () => {
      const s = stateRef.current;
      if (!s) return;
      update();
      render(ctx);
      renderMiniMap();
      animRef.current = requestAnimationFrame(loop);
    };
    animRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animRef.current);
  }, [screen, view, mute]);

  // ===== core update =====
  function update() {
    const s = stateRef.current;
    const p = s.player;
    s.tick++;

    if (p.dead) {
      s.particles = s.particles.filter((pt) => pt.life > 0);
      s.particles.forEach((pt) => { pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.08; pt.life--; pt.alpha = pt.life / pt.maxLife; });
      s.floatingTexts = s.floatingTexts.filter((ft) => ft.life > 0);
      s.floatingTexts.forEach((ft) => { ft.y -= 0.8; ft.life--; ft.alpha = ft.life / ft.maxLife; });
      if (s.tick % 6 === 0 && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        const payload = playerSyncPayload("update");
        if (payload) wsRef.current.send(JSON.stringify(payload));
      }
      if (s.tick % 3 === 0) {
        setUi({
          mode: s.mode,
          hp: p.hp, maxHp: p.maxHp,
          mp: p.mp, maxMp: p.maxMp,
          level: p.level,
          exp: p.exp, expToNext: p.expToNext,
          gold: p.gold,
          inTown: p.inTown,
          inShop: p.inShop,
          skills: p.skills.slice(0, 4).map((x) => ({ ...x })),
          inventory: s.inventory.map((x) => ({ ...x })),
          weapon: p.weapon ? { ...p.weapon } : null,
          basicAttackReadyAt: p.basicAttackReadyAt || 0,
          chat: s.chat.slice(-10),
        });
      }
      if (Date.now() - (p.deadAt || Date.now()) > DOWNED_GRACE_MS) setScreen("gameover");
      return;
    }

    p.skills.forEach((sk) => sk.cd > 0 && sk.cd--);
    if (p.buffs.defUp > 0) p.buffs.defUp--;
    if (p.buffs.critUp > 0) p.buffs.critUp--;
    if (p.buffs.evade > 0) p.buffs.evade--;
    if (p.buffs.regen > 0) p.buffs.regen--;
    if (p.buffs.holyPower > 0) p.buffs.holyPower--;
    if (p.invincible > 0) p.invincible--;

    const keys = keysRef.current;
    let dx = 0, dy = 0;
    if (keys["ArrowLeft"] || keys["a"]) { dx = -p.spd; p.dir = DIR.LEFT; }
    if (keys["ArrowRight"] || keys["d"]) { dx = p.spd; p.dir = DIR.RIGHT; }
    if (keys["ArrowUp"] || keys["w"]) { dy = -p.spd; p.dir = DIR.UP; }
    if (keys["ArrowDown"] || keys["s"]) { dy = p.spd; p.dir = DIR.DOWN; }
    if (dx && dy) { dx *= 0.707; dy *= 0.707; }

    const moving = dx !== 0 || dy !== 0;
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (moving && isPassableTile(tileAt(s.map, nx, p.y).t)) p.x = clamp(nx, TILE / 2, COLS * TILE - TILE / 2);
    if (moving && isPassableTile(tileAt(s.map, p.x, ny).t)) p.y = clamp(ny, TILE / 2, ROWS * TILE - TILE / 2);

    if (moving) {
      p.animTimer++;
      if (p.animTimer > 8) { p.animTimer = 0; p.animFrame = (p.animFrame + 1) % 4; }
      if (!mute && s.tick - footstepRef.current.last > 16) {
        footstepRef.current.last = s.tick;
        const here = tileAt(s.map, p.x, p.y).t;
        const stepKey = s.mode === "dungeon" ? "step_dungeon" : (here === TILE_TYPES.ROAD || here === TILE_TYPES.TOWN || here === TILE_TYPES.FLOOR || here === TILE_TYPES.DOOR) ? "step_road" : "step_grass";
        sfxRef.current?.play(stepKey);
      }
    }

    const here = tileAt(s.map, p.x, p.y);
    p.inTown = [TILE_TYPES.TOWN, TILE_TYPES.FLOOR, TILE_TYPES.DOOR].includes(here.t);
    p.inShop = [TILE_TYPES.FLOOR, TILE_TYPES.DOOR].includes(here.t);

    // portal
    if (s.tick - s.lastPortal > 40) {
      if (s.mode === "field" && here.t === TILE_TYPES.DUNGEON_ENTRANCE) { enterDungeon(); s.lastPortal = s.tick; !mute && sfxRef.current?.play("open"); }
      if (s.mode === "dungeon" && here.t === TILE_TYPES.STAIRS_UP) { ascendDungeon(); s.lastPortal = s.tick; !mute && sfxRef.current?.play("open"); }
      if (s.mode === "dungeon" && here.t === TILE_TYPES.STAIRS_DOWN) { descendDungeon(); s.lastPortal = s.tick; !mute && sfxRef.current?.play("open"); }
    }

    s.camera.x = clamp(p.x - BASE_W / 2, 0, COLS * TILE - BASE_W);
    s.camera.y = clamp(p.y - BASE_H / 2, 0, ROWS * TILE - BASE_H);

    if (s.tick % 180 === 0 && p.mp < p.maxMp) p.mp = Math.min(p.maxMp, p.mp + 5);
    if (p.inTown && s.tick % 60 === 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 8);
    if (p.class === "healer" && s.tick % 90 === 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + Math.max(4, Math.round(p.maxHp * 0.035)));
    if (p.buffs.regen > 0 && s.tick % 45 === 0 && p.hp < p.maxHp) applyHealToTarget(s, p, Math.max(6, Math.round(p.maxHp * 0.05)), "#bbf7d0", false);

    updateChestsFix15();

    updateMonsters();
    updateProjectiles();


    // FIX42_REMOTE_PROJECTILE_UPDATE
    s.remoteProjectiles = (s.remoteProjectiles || []).filter((rp) => rp.life > 0);
    s.remoteProjectiles.forEach((rp) => {
      rp.life--;
      rp.x += rp.vx;
      rp.y += rp.vy;
      const rtFix46 = tileAt(s.map, rp.x, rp.y);
      if (!rtFix46.valid || !isProjectilePassableFix47(rtFix46.t)) { // FIX47_PROJECTILES_PASS_WATER_REMOTE
        spawnParticles(s, rp.x, rp.y, rp.color || "#fbbf24", 10);
        rp.life = 0;
      }
      rp.alpha = rp.life / (rp.maxLife || 1); // FIX46_REMOTE_PROJECTILE_WALL_COLLISION
    });
    s.particles = s.particles.filter((pt) => pt.life > 0);
    s.particles.forEach((pt) => { pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.08; pt.life--; pt.alpha = pt.life / pt.maxLife; });

    s.floatingTexts = s.floatingTexts.filter((ft) => ft.life > 0);
    s.floatingTexts.forEach((ft) => { ft.y -= 0.8; ft.life--; ft.alpha = ft.life / ft.maxLife; });

    if (p.hp <= 0 && !p.dead) knockDownPlayer(s);

    if (s.tick % 120 === 0) {
      saveGameSnapshot(s);
      setSavedGame(loadSavedGame());
    }



    // ONLINE_SYNC_SEND_UPDATE_V2
    if (s.tick % 6 === 0 && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      const payload = playerSyncPayload("update");
      if (payload) wsRef.current.send(JSON.stringify(payload));
    }

    if (s.tick % 3 === 0) {
      setUi({
        mode: s.mode,
        hp: p.hp, maxHp: p.maxHp,
        mp: p.mp, maxMp: p.maxMp,
        level: p.level,
        exp: p.exp, expToNext: p.expToNext,
        gold: p.gold,
        inTown: p.inTown,
        inShop: p.inShop,
        skills: p.skills.slice(0, 4).map((x) => ({ ...x })),
        inventory: s.inventory.map((x) => ({ ...x })),
        weapon: p.weapon ? { ...p.weapon } : null,
        basicAttackReadyAt: p.basicAttackReadyAt || 0,
        chat: s.chat.slice(-10),
      });
    }
  }

  
function addItemToInventorySafe(s, item, qty = 1) {
  if (!s || !item) return;
  const ex = s.inventory.find((i) => i.name === item.name);
  if (ex) ex.qty += qty;
  else s.inventory.push({ ...item, qty });
}
function updateChestsV2() {
  const st = stateRef.current;
  if (!st || !st.chests || !st.player) return;
  const p = st.player;
  st.chests.forEach((ch) => {
    if (!ch || ch.opened) return;
    if (dist(p.x, p.y, ch.x, ch.y) < TILE * 0.95) {
      const online = wsRef.current && wsRef.current.readyState === WebSocket.OPEN && typeof syncChestOpen === "function";
      ch.opened = true;
      if (online) {
        syncChestOpen(ch);
        spawnFloatingText(st, ch.x, ch.y - 22, "OPEN", "#ffd700");
        spawnParticles(st, ch.x, ch.y, "#ffd700", 12);
        return;
      }
      if (ch.reward?.kind === "gold") { p.gold += ch.reward.gold || 0; spawnFloatingText(st, ch.x, ch.y - 24, "+" + (ch.reward.gold || 0) + "G", "#ffd700"); }
      else if (ch.reward?.kind === "item") { const item = ITEM_TYPES[ch.reward.itemIndex || 0] || ITEM_TYPES[0]; addItemToInventorySafe(st, item, ch.reward.qty || 1); spawnFloatingText(st, ch.x, ch.y - 24, item.name + " GET", "#4ade80"); }
      else if (ch.reward?.item) addItemToInventorySafe(st, ch.reward.item, ch.reward.item.qty || 1);
      spawnParticles(st, ch.x, ch.y, "#ffd700", 18);
      !mute && sfxRef.current?.play("coin");
    }
  });
}

function loadSavedGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveGameSnapshot(st) {
  if (!st?.player) return;
  const p = st.player;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      savedAt: Date.now(),
      playerName: p.name,
      class: p.class,
      player: {
        level: p.level,
        exp: p.exp,
        expToNext: p.expToNext,
        gold: p.gold,
        hp: Math.max(1, p.hp),
        maxHp: p.maxHp,
        mp: p.mp,
        maxMp: p.maxMp,
        atk: p.atk,
        def: p.def,
        spd: p.spd,
        weapon: p.weapon ? { ...p.weapon } : null,
      },
      inventory: (st.inventory || []).map((it) => ({ ...it })),
    }));
  } catch {}
}


function addItemToInventoryFix15(st, item, qty = 1) { if (!st || !item) return; const ex = st.inventory.find((i) => i.name === item.name); if (ex) ex.qty += qty; else st.inventory.push({ ...item, qty }); }
function updateChestsFix15() {
  const st = stateRef.current; if (!st || !st.player) return;
  const list = st.chests || st.field?.chests || [];
  if (!list.length) return;
  const p = st.player;
  list.forEach((ch) => {
    if (!ch || ch.opened) return;
    if (dist(p.x, p.y, ch.x, ch.y) < TILE * 1.15) {
      ch.opened = true;
      const online = wsRef.current && wsRef.current.readyState === WebSocket.OPEN && typeof syncChestOpen === "function";
      if (online) { syncChestOpen(ch); spawnFloatingText(st, ch.x, ch.y - 24, "OPEN", "#ffd700"); spawnParticles(st, ch.x, ch.y, "#ffd700", 14); return; }
      if (ch.reward?.kind === "gold") { p.gold += ch.reward.gold || 0; spawnFloatingText(st, ch.x, ch.y - 24, "+" + (ch.reward.gold || 0) + "G", "#ffd700"); }
      else if (ch.reward?.kind === "item") { const item = ITEM_TYPES[ch.reward.itemIndex || 0] || ITEM_TYPES[0]; addItemToInventoryFix15(st, item, ch.reward.qty || 1); spawnFloatingText(st, ch.x, ch.y - 24, item.name + " GET", "#4ade80"); }
      else if (ch.reward?.kind === "weapon") { const weapon = WEAPON_TYPES[ch.reward.weaponIndex || 0] || WEAPON_TYPES[0]; addInventoryItemFix22(st, weapon, 1); spawnFloatingText(st, ch.x, ch.y - 24, weapon.name + " GET", "#fbbf24"); }
      else if (ch.reward?.item) { addItemToInventoryFix15(st, ch.reward.item, ch.reward.item.qty || 1); spawnFloatingText(st, ch.x, ch.y - 24, ch.reward.item.name + " GET", "#4ade80"); }
      spawnParticles(st, ch.x, ch.y, "#ffd700", 18); !mute && sfxRef.current?.play("coin");
    }
  });
}

function updateMonsters() {
    const s = stateRef.current;
    const p = s.player;
    s.monsters.forEach((m) => {
      if (!m.alive) return;
      if (m.hurt > 0) m.hurt--;
      if (m.slow > 0) m.slow--;
      if (m.serverOwned) {
        // FIX20_SERVER_OWNED_OFFLINE_ONLY_DAMAGE
        m.animTimer = (m.animTimer || 0) + 1;
        if (m.animTimer > 12) { m.animTimer = 0; m.animFrame = ((m.animFrame || 0) + 1) % 4; }
        const onlineWorld = wsRef.current && wsRef.current.readyState === WebSocket.OPEN;
        if (!onlineWorld) {
          const cdServer = dist(p.x, p.y, m.x, m.y);
          if (cdServer < TILE * 0.9 && p.invincible === 0 && s.tick % 90 === 0) {
            if (p.buffs.evade > 0 && Math.random() < (p.class === "healer" ? 0.45 : 0.28)) {
              spawnFloatingText(s, p.x, p.y - 20, "回避", "#93c5fd");
              return;
            }
            const defBonus = p.buffs.defUp > 0 ? (p.class === "healer" ? 18 : 8) : 0;
            const rawAtk = Math.max(4, Math.round((m.atk || (8 + (m.level || 1) * 2.2)) * 0.65));
            const dmg = Math.max(1, rawAtk - (p.def + defBonus) + randInt(-2, 2));
            p.hp = Math.max(0, p.hp - dmg);
            p.invincible = 60;
            spawnFloatingText(s, p.x, p.y - 20, "-" + dmg, "#ef4444");
            spawnParticles(s, p.x, p.y, "#ef4444", 6);
            !mute && sfxRef.current?.play("hit");
          }
          const ally = (s.otherPlayers || []).find((op) => !op.dead && dist(op.x, op.y, m.x, m.y) < TILE * 0.85);
          if (ally && s.tick % 120 === 0) {
            damageAlly(s, ally, Math.max(1, Math.round((m.atk || 8) * 0.45) - 4 + randInt(-1, 2)));
          }
        }
        return;
      }

      m.moveTimer--;
      if (m.moveTimer <= 0) {
        m.moveTimer = randInt(40, 120);
        const pdx = p.x - m.x, pdy = p.y - m.y;
        const d = Math.hypot(pdx, pdy);
        if (d < TILE * 5) {
          const sp = 1.1 + Math.random();
          m.tx = m.x + (pdx / (d || 1)) * sp * TILE;
          m.ty = m.y + (pdy / (d || 1)) * sp * TILE;
        } else {
          const dirs = [[TILE, 0], [-TILE, 0], [0, TILE], [0, -TILE]];
          const [ddx, ddy] = dirs[randInt(0, 3)];
          m.tx = m.x + ddx;
          m.ty = m.y + ddy;
        }
      }

      const mdx = m.tx - m.x, mdy = m.ty - m.y;
      const md = Math.hypot(mdx, mdy);
      const slowMul = m.slow > 0 ? 0.55 : 1;
      if (md > 1) {
        const step = Math.min(md, 2.0 * slowMul);
        const nmx = m.x + (mdx / md) * step;
        const nmy = m.y + (mdy / md) * step;
        const t = tileAt(s.map, nmx, nmy);
        if (t.valid && isPassableTile(t.t)) { m.x = nmx; m.y = nmy; }
      }

      const cd = dist(p.x, p.y, m.x, m.y);
      if (cd < TILE * 0.9 && p.invincible === 0 && s.tick % 75 === 0) {
        if (p.buffs.evade > 0 && Math.random() < (p.class === "healer" ? 0.45 : 0.28)) {
          spawnFloatingText(s, p.x, p.y - 20, "回避", "#93c5fd");
          return;
        }
        const defBonus = p.buffs.defUp > 0 ? (p.class === "healer" ? 18 : 8) : 0;
        const dmg = Math.max(1, m.atk - (p.def + defBonus) + randInt(-3, 3));
        p.hp = Math.max(0, p.hp - dmg);
        p.invincible = 60;
        spawnFloatingText(s, p.x, p.y - 20, `-${dmg}`, "#ef4444");
        spawnParticles(s, p.x, p.y, "#ef4444", 6);
        !mute && sfxRef.current?.play("hit");
      }
      const ally = (s.otherPlayers || []).find((op) => !op.dead && dist(op.x, op.y, m.x, m.y) < TILE * 0.85);
      if (ally && s.tick % 105 === 0) {
        damageAlly(s, ally, Math.max(1, Math.round(m.atk * 0.45) - 4 + randInt(-1, 2)));
      }
    });

    s.otherPlayers.forEach((op) => {
      if (op.dead) return;
      op.moveTimer--;
      if (op.moveTimer <= 0) {
        op.moveTimer = randInt(60, 200);
        const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
        const [ddx, ddy] = dirs[randInt(0, 3)];
        op.x = clamp(op.x + ddx * TILE, TILE / 2, COLS * TILE - TILE / 2);
        op.y = clamp(op.y + ddy * TILE, TILE / 2, ROWS * TILE - TILE / 2);
        op.dir = ddx > 0 ? DIR.RIGHT : ddx < 0 ? DIR.LEFT : ddy > 0 ? DIR.DOWN : DIR.UP;
      }
      op.animTimer = (op.animTimer || 0) + 1;
      if (op.animTimer > 12) { op.animTimer = 0; op.animFrame = (op.animFrame + 1) % 4; }
    });
  }

  function updateProjectiles() {
    const s = stateRef.current;
    s.projectiles = s.projectiles.filter((pr) => pr.life > 0);
    s.projectiles.forEach((pr) => {
      pr.life--; pr.x += pr.vx; pr.y += pr.vy; pr.alpha = pr.life / pr.maxLife;
      const t = tileAt(s.map, pr.x, pr.y);
      if (!t.valid || !isProjectilePassableFix47(t.t)) { pr.life = 0; spawnParticles(s, pr.x, pr.y, pr.color, 10); sendParticleFxFix46(pr.x, pr.y, pr.color, 10, "projectileWallImpact"); /* FIX47_PROJECTILES_PASS_WATER_LOCAL */ return; }
      s.monsters.forEach((m) => {
        if (!m.alive || pr.life <= 0) return;
        if (dist(pr.x, pr.y, m.x, m.y) < TILE * 0.45 * m.size) {
          const real = Math.max(1, Math.round(pr.dmg) - m.def);
          m.hp -= real; m.hurt = 10;
          spawnFloatingText(s, m.x, m.y - 24, `-${real}`, pr.color);
          spawnParticles(s, m.x, m.y, pr.color, 8);
          sendSkillFxFix31(m, pr.color, pr.kind || "projectile"); // FIX31_PROJECTILE_SKILL_FX
          !mute && sfxRef.current?.play("hit");
          if (pr.kind === "slow") m.slow = 120;
          syncMonsterState(m);
          // ONLINE_MONSTER_SYNC_AFTER_HIT_V1
          syncMonsterState(m);
      // ONLINE_MONSTER_SYNC_AFTER_HIT_V1
      if (m.hp <= 0) { if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) m.hp = 1; else killMonster(m); }
          if (!pr.pierce) pr.life = 0;
        }
      });
    });
  }

  function killMonster(m) {
    const s = stateRef.current;
    const p = s.player;
    m.alive = false;
    const expGain = m.exp + Math.floor(m.level * 4);
    const goldGain = m.gold + Math.floor(m.level * 2);
    p.exp += expGain;
    p.gold += goldGain;
    spawnFloatingText(s, m.x, m.y - 6, `+${expGain}EXP`, "#fbbf24");
    spawnFloatingText(s, m.x, m.y + 14, `+${goldGain}G`, "#ffd700");
    spawnParticles(s, m.x, m.y, m.color, 18);
    !mute && sfxRef.current?.play("coin");

    while (p.exp >= p.expToNext) {
      p.exp -= p.expToNext;
      p.level++;
      p.expToNext = Math.floor(p.expToNext * 1.5);
      p.maxHp += 12; p.hp = p.maxHp;
      p.maxMp += 8; p.mp = p.maxMp;
      p.atk += 3; p.def += 2;
      spawnFloatingText(s, p.x, p.y - 60, `LEVEL UP! Lv${p.level}`, "#ffd700");
      spawnParticles(s, p.x, p.y, "#ffd700", 30);
      !mute && sfxRef.current?.play("level");
    }

    if (s.mode === "field") {
      setTimeout(() => {
        if (!stateRef.current) return;
        m.alive = true; m.hp = m.maxHp;
        let rx = 0, ry = 0;
        for (let i = 0; i < 120; i++) {
          rx = randInt(0, COLS - 1); ry = randInt(0, ROWS - 1);
          const tt = stateRef.current.map[ry][rx];
          if (isPassableTile(tt) && tt !== TILE_TYPES.TOWN && tt !== TILE_TYPES.WATER) break;
        }
        m.x = rx * TILE + TILE / 2;
        m.y = ry * TILE + TILE / 2;
        m.tx = m.x; m.ty = m.y;
      }, 8000);
    }
  }

  function spawnParticles(s, x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1 + Math.random() * 3;
      s.particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 2, color, life: 26 + randInt(0, 20), maxLife: 50, alpha: 1, size: 2.5 + Math.random() * 3 });
    }
  }

  function spawnFloatingText(s, x, y, text, color) {
  // FIX63_SUPPRESS_NEUTRAL_MINUS_ONE_TEXT
  const textFix63 = String(text ?? "");
  const colorFix63 = String(color ?? "").toLowerCase();
  if ((textFix63 === "-1" || textFix63 === "−1") && !colorFix63.includes("ef4444") && !colorFix63.includes("f87171") && !colorFix63.includes("red")) {
    return;
  }

    s.floatingTexts.push({ x, y, text, color, life: 60, maxLife: 60, alpha: 1 });
  }

  function allyTargets(s, includeDead = false) {
    const p = s.player;
    const remoteAllies = Object.values(remotePlayersRef.current || {})
      .filter((a) => (a.mode || "field") === (s.mode || "field"))
      .filter((a) => s.mode !== "dungeon" || (a.dungeonLevel || 1) === (s.dungeonLevel || 1))
      .map((a) => ({ ...a, remote: true }));
    return [p, ...(s.otherPlayers || []), ...remoteAllies].filter((a) => a && (includeDead || !a.dead));
  }

  function pickHealTarget(s, range = TILE * 5) {
    const p = s.player;
    let best = null;
    let bestMissing = 0;
    allyTargets(s).forEach((a) => {
      if (a.maxHp <= 0 || a.hp >= a.maxHp) return;
      if (a !== p && dist(p.x, p.y, a.x, a.y) > range) return;
      const missing = a.maxHp - a.hp;
      if (missing > bestMissing) { best = a; bestMissing = missing; }
    });
    return best;
  }

  function pickReviveTarget(s, range = TILE * 5) {
    const p = s.player;
    return allyTargets(s, true).find((a) => a !== p && a.dead && dist(p.x, p.y, a.x, a.y) <= range) || null;
  }

  function applyHealToTarget(s, target, amount, color = "#4ade80", notifyRemote = true) {
    if (!target || target.dead) return false;
    const before = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + amount);
    const gained = target.hp - before;
    if (gained <= 0) return false;
    if (target.remote) {
      remotePlayersRef.current = {
        ...remotePlayersRef.current,
        [target.id]: { ...(remotePlayersRef.current[target.id] || target), hp: target.hp, maxHp: target.maxHp, dead: false },
      };
      if (notifyRemote) sendSupportSkill("heal", target, gained);
    }
    spawnFloatingText(s, target.x, target.y - 58, `+${gained}`, color);
    spawnParticles(s, target.x, target.y, color, 14);
    return true;
  }

  function reviveTarget(s, target, color = "#fef08a", notifyRemote = true) {
    if (!target?.dead) return false;
    target.dead = false;
    const revivedHp = typeof target.reviveHp === "number" ? target.reviveHp : Math.round(target.maxHp * 0.45);
    target.hp = Math.max(1, Math.min(target.maxHp, revivedHp));
    target.deadAt = 0;
    if (target === s.player) target.invincible = 120;
    if (target.remote) {
      remotePlayersRef.current = {
        ...remotePlayersRef.current,
        [target.id]: { ...(remotePlayersRef.current[target.id] || target), hp: target.hp, maxHp: target.maxHp, dead: false },
      };
      if (notifyRemote) sendSupportSkill("revive", target, target.hp);
    }
    spawnFloatingText(s, target.x, target.y - 62, "復活!", color);
    spawnParticles(s, target.x, target.y, color, 28);
    return true;
  }

  function knockDownPlayer(s) {
    const p = s.player;
    if (p.dead) return;
    if (p.class === "healer" && p.mp >= 40) {
      p.mp -= 40;
      p.hp = Math.max(1, Math.round(p.maxHp * 0.45));
      p.dead = false;
      p.invincible = 180;
      p.buffs.regen = Math.max(p.buffs.regen || 0, 240);
      spawnFloatingText(s, p.x, p.y - 54, "奇跡の復活!", "#fef08a");
      spawnParticles(s, p.x, p.y, "#fef08a", 34);
      !mute && sfxRef.current?.play("level");
      return;
    }
    p.hp = 0;
    p.dead = true;
    p.deadAt = Date.now();
    keysRef.current = {};
    spawnFloatingText(s, p.x, p.y - 48, "戦闘不能", "#fb7185");
    spawnParticles(s, p.x, p.y, "#fb7185", 18);
    !mute && sfxRef.current?.play("dead");
  }

  function damageAlly(s, target, dmg) {
    if (!target || target.dead) return;
    target.hp = Math.max(0, target.hp - dmg);
    spawnFloatingText(s, target.x, target.y - 20, `-${dmg}`, "#ef4444");
    spawnParticles(s, target.x, target.y, "#ef4444", 6);
    if (target.hp <= 0) {
      target.dead = true;
      spawnFloatingText(s, target.x, target.y - 44, "戦闘不能", "#fb7185");
    }
  }

  // ===== actions =====
  function basicAttack() {
    // FIX60_BASIC_ATTACK_COOLDOWN_CHECK
    const stFix60 = stateRef.current;
    const pFix60 = stFix60?.player;
    if (pFix60?.dead) return;
    const nowFix60 = Date.now();
    const cdMsFix60 = (typeof BASIC_ATTACK_CD_MS_FIX60 !== "undefined" ? BASIC_ATTACK_CD_MS_FIX60 : 360);
    if (pFix60 && pFix60.basicAttackReadyAt && nowFix60 < pFix60.basicAttackReadyAt) {
      return;
    }


    const s = stateRef.current; const p = s.player;
    // FIX61: removed old tick gate; cooldown is time-based now.
    const { x: vx, y: vy } = dirVec(p.dir);
    const melee = p.class === "warrior" || p.class === "rogue" || p.class === "healer";
    if (melee) {
      const cx = p.x + vx * TILE * 0.75;
      const cy = p.y + vy * TILE * 0.75;
// ============================================================
// ✅ v3.2 の「792行目（cy を計算した直後）」から下を全部ここに置き換え/追記してください
// 使い方：
// 1) src/App.jsx を開く
// 2) いま止まっている行（`const cy = p.y + vy * TILE * 0.75;`）の “次の行” に、
//    このコードを「そのまま最後まで」貼り付ける
// 3) 保存
// ============================================================

    if (pFix60) pFix60.basicAttackReadyAt = Date.now() + cdMsFix60; // FIX60_BASIC_ATTACK_START_CD
    const dmgMul = p.class === "healer" ? (p.buffs.holyPower > 0 ? 1.55 : 1.25) : 0.9;
    const dmg = p.atk * dmgMul + randInt(-2, 3);
    spawnParticles(s, cx, cy, p.color, 6);

    let hit = false;
    s.monsters.forEach((m) => {
      if (!m.alive) return;
      if (dist(cx, cy, m.x, m.y) < TILE * 0.9) {
        hit = true;
        const real = Math.max(1, Math.round(dmg) - m.def);
        m.hp -= real;
        m.hurt = 10;
          syncMonsterState(m);
          // SERVER_AUTHORITATIVE_HIT_SEND_PATCH
        spawnFloatingText(s, m.x, m.y - 24, `-${real}`, "#e2e8f0");
        spawnParticles(s, m.x, m.y, "#e2e8f0", 8);
        !mute && sfxRef.current?.play("hit");
        syncMonsterState(m);
          // ONLINE_MONSTER_SYNC_AFTER_HIT_V1
          syncMonsterState(m);
      // ONLINE_MONSTER_SYNC_AFTER_HIT_V1
      if (m.hp <= 0) { if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) m.hp = 1; else killMonster(m); }
      }
    });

    if (hit && p.class === "healer") {
      applyHealToTarget(s, p, Math.max(3, Math.round(p.atk * 0.35 + p.maxHp * 0.035)), "#bbf7d0", false);
    }
    if (!hit) spawnFloatingText(s, cx, cy - 18, "スカッ", "#94a3b8");
    return;
  }

  // ranged basic
  const speed = p.class === "archer" ? 7.5 : 6.0;
  const color = p.class === "archer" ? "#a7f3d0" : "#f472b6";
  if (pFix60) pFix60.basicAttackReadyAt = Date.now() + cdMsFix60; // FIX60_BASIC_ATTACK_START_CD
    const dmg = p.atk * (p.class === "archer" ? 0.75 : 0.85) + randInt(-2, 4);

  s.projectiles.push({
    id: uid(),
    kind: "basic",
    x: p.x,
    y: p.y,
    vx: vx * speed,
    vy: vy * speed,
    dmg,
    color,
    life: 55,
    maxLife: 55,
    alpha: 1,
    pierce: false,
  });
        sendSkillProjectileFix42(s.projectiles[s.projectiles.length - 1]); // FIX42_SEND_PROJECTILE_LAUNCH

  !mute && sfxRef.current?.play("skill");
}

function useSkill(idx) {
  const s = stateRef.current;
  if (!s) return;
  const p = s.player;
  if (p.dead) return;
  const sk = p.skills?.[idx];
  if (!sk) return;

  if (p.level < sk.unlock) {
    spawnFloatingText(s, p.x, p.y - 40, `Lv${sk.unlock}で解放`, "#94a3b8");
    return;
  }
  if (sk.cd > 0) return;
  if (p.mp < sk.mp) {
    spawnFloatingText(s, p.x, p.y - 40, "MP不足!", "#8b5cf6");
    return;
  }
  if (sk.kind === "heal" && !pickHealTarget(s, sk.range ? TILE * sk.range : TILE * 5)) {
    spawnFloatingText(s, p.x, p.y - 40, "回復対象がいない", "#94a3b8");
    return;
  }
  if (sk.kind === "revive" && !pickReviveTarget(s, sk.range ? TILE * sk.range : TILE * 5)) {
    spawnFloatingText(s, p.x, p.y - 40, "復活対象がいない", "#94a3b8");
    return;
  }

  p.mp -= sk.mp;
  sk.cd = sk.maxCd;

  spawnParticles(s, p.x, p.y, sk.color || p.color, 16);
  sendParticleFxFix46(p.x, p.y, sk.color || p.color, 16, "skillCast"); // FIX46_SKILL_CAST_PARTICLE_SEND
  spawnFloatingText(s, p.x, p.y - 40, sk.name + "！", sk.color || p.color);
  !mute && sfxRef.current?.play("skill");

  const { x: vx, y: vy } = dirVec(p.dir);

  // buff
  if (sk.kind === "buff") {
    if (p.class === "healer" && sk.name.includes("神域")) {
      const range = TILE * (sk.range || 7);
      p.buffs.defUp = 720;
      p.buffs.critUp = 720;
      p.buffs.evade = 480;
      p.buffs.regen = 720;
      p.buffs.holyPower = 720;
      const pulseHeal = Math.round(p.maxHp * 0.38 + p.atk * 2.2);
      let healed = 0;
      allyTargets(s).forEach((a) => {
        if (dist(p.x, p.y, a.x, a.y) <= range && applyHealToTarget(s, a, pulseHeal, "#fbbf24")) healed++;
      });
      spawnFloatingText(s, p.x, p.y - 66, healed ? `神域 +${healed}` : "神域展開", "#fbbf24");
      spawnParticles(s, p.x, p.y, "#fbbf24", 42);
      sendParticleFxFix46(p.x, p.y, "#fbbf24", 30, "sanctuary");
      return;
    }
    if (sk.name.includes("防御")) p.buffs.defUp = 360;
    if (sk.name.includes("鷹")) p.buffs.critUp = 360;
    if (sk.name.includes("煙")) p.buffs.evade = 300;
    spawnFloatingText(s, p.x, p.y - 60, "BUFF!", "#60a5fa");
    return;
  }

  // heal
  if (sk.kind === "heal") {
    const heal = Math.round(p.atk * sk.power + randInt(18, 30) + (p.class === "healer" ? p.maxHp * 0.18 : 0));
    const target = pickHealTarget(s, sk.range ? TILE * sk.range : TILE * 5);
    applyHealToTarget(s, target, heal, "#4ade80");
    if (p.class === "healer") {
      const range = sk.range ? TILE * sk.range : TILE * 7;
      const splash = Math.max(8, Math.round(heal * 0.45));
      allyTargets(s).forEach((a) => {
        if (a !== target && dist(p.x, p.y, a.x, a.y) <= range) applyHealToTarget(s, a, splash, "#86efac");
      });
      p.buffs.regen = Math.max(p.buffs.regen || 0, 180);
    }
    sendParticleFxFix46(target.x, target.y, "#4ade80", 14, "heal");
    return;
  }

  if (sk.kind === "revive") {
    const target = pickReviveTarget(s, sk.range ? TILE * sk.range : TILE * 5);
    if (target) target.reviveHp = Math.round(target.maxHp * (p.class === "healer" ? 0.8 : 0.45));
    if (reviveTarget(s, target, sk.color || "#fef08a")) {
      if (target) delete target.reviveHp;
      if (p.class === "healer") applyHealToTarget(s, p, Math.round(p.maxHp * 0.25 + p.atk), "#fef08a", false);
      sendParticleFxFix46(target.x, target.y, sk.color || "#fef08a", 24, "revive");
    }
    return;
  }

  // dash
  if (sk.kind === "dash") {
    const dash = TILE * sk.range;
    const nx = p.x + vx * dash;
    const ny = p.y + vy * dash;
    // step-wise collision
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const tx = p.x + (vx * dash * (i + 1)) / steps;
      const ty = p.y + (vy * dash * (i + 1)) / steps;
      const t = tileAt(s.map, tx, ty);
      if (!t.valid || !isPassableTile(t.t)) break;
      p.x = clamp(tx, TILE / 2, COLS * TILE - TILE / 2);
      p.y = clamp(ty, TILE / 2, ROWS * TILE - TILE / 2);
    }
    spawnParticles(s, p.x, p.y, sk.color, 18);
    return;
  }

  // dot skill
  const dot = sk.kind === "dot";

  // projectile skills
  if (sk.kind === "proj" || sk.kind === "slow" || dot) {
    const speed = sk.kind === "slow" ? 6.2 : 6.4;
    s.projectiles.push({
      id: uid(),
      kind: sk.kind === "slow" ? "slow" : dot ? "dot" : "basic",
      x: p.x,
      y: p.y,
      vx: vx * speed,
      vy: vy * speed,
      dmg: p.atk * sk.power + randInt(-2, 6),
      color: sk.color,
      life: 80,
      maxLife: 80,
      alpha: 1,
      pierce: false,
    });
        sendSkillProjectileFix42(s.projectiles[s.projectiles.length - 1]); // FIX42_SEND_PROJECTILE_LAUNCH
    return;
  }

  // multi
  if (sk.kind === "multi") {
    const count = 3;
    const baseSpd = 7.2;
    const baseAng = Math.atan2(vy, vx);
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 0.12;
      const ang = baseAng + spread;
      s.projectiles.push({
        id: uid(),
        kind: "basic",
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * baseSpd,
        vy: Math.sin(ang) * baseSpd,
        dmg: p.atk * sk.power + randInt(-2, 4),
        color: sk.color,
        life: 70,
        maxLife: 70,
        alpha: 1,
        pierce: false,
      });
        sendSkillProjectileFix42(s.projectiles[s.projectiles.length - 1]); // FIX42_SEND_PROJECTILE_LAUNCH
    }
    return;
  }

  // pierce
  if (sk.kind === "pierce") {
    const baseSpd = 8.0;
    s.projectiles.push({
      id: uid(),
      kind: "pierce",
      x: p.x,
      y: p.y,
      vx: vx * baseSpd,
      vy: vy * baseSpd,
      dmg: p.atk * sk.power + randInt(-2, 6),
      color: sk.color,
      life: 90,
      maxLife: 90,
      alpha: 1,
      pierce: true,
    });
        sendSkillProjectileFix42(s.projectiles[s.projectiles.length - 1]); // FIX42_SEND_PROJECTILE_LAUNCH
    return;
  }

  // aoe
  const radius = TILE * sk.range;
  const dmgAOE = p.atk * sk.power + randInt(-5, 8);
  applyAOE(p.x, p.y, radius, dmgAOE, sk.color, { slow: sk.name.includes("氷") });
  if (p.class === "healer" && sk.name.includes("聖光")) {
    const pulse = Math.max(10, Math.round(p.atk * 1.2 + p.maxHp * 0.08));
    allyTargets(s).forEach((a) => {
      if (dist(p.x, p.y, a.x, a.y) <= radius) applyHealToTarget(s, a, pulse, "#fef3c7");
    });
  }
}


function syncMonsterState(m) {
  // FIX30_ATTACK_FX_SEND
  sendAttackFxFix30(m);
  if (!m || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  wsRef.current.send(JSON.stringify({
    type: "monsterState",
    monster: { id: m.id, hp: m.hp, alive: !!m.alive, x: m.x, y: m.y }
  }));
}

function syncChestOpen(ch) {
  if (!ch || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  wsRef.current.send(JSON.stringify({ type: "chestOpen", chestId: ch.id }));
}

// ONLINE_MONSTER_CHEST_SYNC_HELPERS





function normalizeRemotePlayerFix21(pl) {
  if (!pl) return pl;
  const d = Number(pl.dir);
  const base = CLASSES[pl.class] || CLASSES.warrior;
  const maxHp = Math.max(1, Number(pl.maxHp || base.hp));
  return {
    ...pl,
    dir: Number.isFinite(d) ? d : DIR.DOWN,
    mode: pl.mode || "field",
    dungeonLevel: Number(pl.dungeonLevel || 0),
    maxHp,
    hp: clamp(Number(pl.hp ?? maxHp), 0, maxHp),
    dead: !!pl.dead,
  };
}

function sendSupportSkill(kind, target, amount) {
  const st = stateRef.current;
  if (!st || !target?.remote || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  wsRef.current.send(JSON.stringify({
    type: "supportSkill",
    id: onlineIdRef.current,
    targetId: target.id,
    kind,
    amount: Math.max(1, Math.round(amount || 1)),
    mode: st.mode || "field",
    dungeonLevel: st.mode === "dungeon" ? st.dungeonLevel || 1 : 0,
    x: target.x,
    y: target.y,
  }));
}

function receiveSupportSkill(msg) {
  const st = stateRef.current;
  if (!st) return;
  const targetId = String(msg.targetId || "");
  const kind = msg.kind === "revive" ? "revive" : "heal";
  const amount = Math.max(1, Math.round(Number(msg.amount || 1)));
  const color = kind === "revive" ? "#fef08a" : "#4ade80";

  if (targetId === onlineIdRef.current) {
    if (kind === "revive") reviveTarget(st, st.player, color, false);
    else applyHealToTarget(st, st.player, amount, color, false);
    return;
  }

  const remote = remotePlayersRef.current?.[targetId];
  if (!remote) return;
  const maxHp = Math.max(1, Number(msg.maxHp || remote.maxHp || 1));
  const next = {
    ...remote,
    maxHp,
    hp: typeof msg.hp === "number" ? clamp(msg.hp, 0, maxHp) : (kind === "revive" ? Math.max(1, Math.round(maxHp * 0.45)) : Math.min(maxHp, (remote.hp || 0) + amount)),
    dead: false,
  };
  remotePlayersRef.current = { ...remotePlayersRef.current, [targetId]: next };
  spawnFloatingText(st, next.x, next.y - 58, kind === "revive" ? "復活!" : `+${amount}`, color);
  spawnParticles(st, next.x, next.y, color, kind === "revive" ? 24 : 12);
}








function sendParticleFxFix46(x, y, color = "#fbbf24", count = 10, kind = "fx") {
  const st = stateRef.current;
  if (!st || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  wsRef.current.send(JSON.stringify({
    type: "particleFx",
    id: onlineIdRef.current,
    mode: st.mode || "field",
    x,
    y,
    color,
    count,
    kind,
  }));
}

function sendSkillProjectileFix42(pr) {
  const st = stateRef.current;
  if (!st || !pr || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  const vx = Number(pr.vx || 0), vy = Number(pr.vy || 0);
  if (!Number.isFinite(vx) || !Number.isFinite(vy)) return;
  wsRef.current.send(JSON.stringify({
    type: "skillProjectile",
    id: onlineIdRef.current,
    mode: st.mode || "field",
    x: Number(pr.x || 0),
    y: Number(pr.y || 0),
    vx,
    vy,
    color: pr.color || "#fbbf24",
    life: Math.min(90, Number(pr.life || pr.maxLife || 60)),
    size: Number(pr.size || pr.radius || 5),
    kind: pr.kind || "projectile",
  }));
}

function sendSkillFxFix31(target, color = "#fbbf24", kind = "skill") {
  const st = stateRef.current;
  if (!st || !target || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  const p = st.player;
  wsRef.current.send(JSON.stringify({
    type: "attackFx",
    id: onlineIdRef.current,
    mode: st.mode || "field",
    kind,
    x: p.x,
    y: p.y,
    tx: target.x,
    ty: target.y,
    color,
    count: kind === "projectile" ? 14 : 18,
  }));
}

function sendAttackFxFix30(target) {
  const st = stateRef.current;
  if (!st || !target || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
  const p = st.player;
  wsRef.current.send(JSON.stringify({
    type: "attackFx",
    id: onlineIdRef.current,
    mode: st.mode || "field",
    x: p.x,
    y: p.y,
    tx: target.x,
    ty: target.y,
    color: "#e2e8f0",
  }));
}

function monsterFromServer(sm, prev = null) {
  const type = MONSTER_TYPES[sm.typeIndex ?? 0] || MONSTER_TYPES[0];
  const oldHp = prev?._lastHp ?? prev?.hp ?? sm.hp ?? sm.maxHp ?? type.hp;
  const hp = sm.hp ?? sm.maxHp ?? type.hp;
  return { id: sm.id, ...type, level: sm.level || 1, maxHp: sm.maxHp || type.hp, hp, x: sm.x || TILE, y: sm.y || TILE, tx: sm.x || TILE, ty: sm.y || TILE, alive: !!sm.alive, hurt: hp < oldHp ? 12 : (prev?.hurt || 0), slow: 0, dot: 0, moveTimer: 999999, serverOwned: true, _lastHp: hp, mode: sm.mode || "field" };
}

function applyRewardFix57(st, msg) {
  if (!st || !msg) return;
  const p = st.player;
  const exp = Number(msg.exp || 0);
  const gold = Number(msg.gold || 0);
  p.exp += exp;
  p.gold += gold;
  if (exp || gold) spawnFloatingText(st, p.x, p.y - 55, "+" + exp + "EXP +" + gold + "G", "#ffd700");
  while (p.exp >= p.expToNext) {
    p.exp -= p.expToNext;
    p.level++;
    p.expToNext = Math.floor(p.expToNext * 1.5);
    p.maxHp += 12;
    p.hp = p.maxHp;
    p.maxMp += 8;
    p.mp = p.maxMp;
    p.atk += 3;
    p.def += 2;
    spawnFloatingText(st, p.x, p.y - 75, "LEVEL UP!", "#a78bfa");
  }
}

function addRewardItemFix57(st, item, qty = 1) {
  if (!st || !item) return;
  if (typeof addInventoryItemFix22 === "function") { addInventoryItemFix22(st, item, qty); return; }
  if (typeof addItemToInventorySafe === "function") { addItemToInventorySafe(st, item, qty); return; }
  if (typeof addItemToInventoryFix15 === "function") { addItemToInventoryFix15(st, item, qty); return; }
  if (typeof addItemToInventory === "function") { addItemToInventory(st, item, qty); return; }
  const ex = st.inventory.find((i) => i.name === item.name && i.type === item.type && (i.atk || 0) === (item.atk || 0));
  if (ex && item.type !== "weapon") ex.qty = (ex.qty || 1) + qty;
  else st.inventory.push({ ...item, qty });
}

function applyChestRewardFix57(st, msg) {
  if (!st || !msg || !msg.reward) return;
  const r = msg.reward;
  const p = st.player;
  const rewardKey = String(msg.chestId || "") + ":" + JSON.stringify(r);
  if (!window.__chestRewardSeenFix57) window.__chestRewardSeenFix57 = {};
  if (msg.chestId && window.__chestRewardSeenFix57[rewardKey]) return;
  if (msg.chestId) window.__chestRewardSeenFix57[rewardKey] = Date.now();

  if (r.kind === "gold") {
    const gold = Number(r.gold || 0);
    p.gold += gold;
    spawnFloatingText(st, p.x, p.y - 65, "+" + gold + "G", "#ffd700");
    return;
  }
  if (r.kind === "item") {
    const item = ITEM_TYPES[r.itemIndex || 0] || ITEM_TYPES[0];
    if (item) {
      addRewardItemFix57(st, item, r.qty || 1);
      spawnFloatingText(st, p.x, p.y - 65, item.name + " GET", "#4ade80");
    }
    return;
  }
  if (r.kind === "weapon") {
    const weapon = WEAPON_TYPES[r.weaponIndex || 0] || WEAPON_TYPES[0];
    if (weapon) {
      addRewardItemFix57(st, weapon, 1);
      spawnFloatingText(st, p.x, p.y - 65, weapon.name + " GET", "#fbbf24");
    }
    return;
  }
  if (r.item) {
    addRewardItemFix57(st, r.item, r.item.qty || 1);
    spawnFloatingText(st, p.x, p.y - 65, (r.item.name || "ITEM") + " GET", "#4ade80");
  }
}

function applyServerWorld(msg) {
  const st = stateRef.current; if (!st) return;
  st.serverWorld = { ...(st.serverWorld || {}), ...msg };
  if (Array.isArray(msg.dungeonFloors)) {
    st.serverWorld.dungeonFloors = msg.dungeonFloors;
    msg.dungeonFloors.forEach((floor) => {
      const level = Number(floor.floor || 1);
      st.dungeonFloors[level - 1] = {
        floor: level,
        map: floor.map,
        entry: floor.entry || { x: 2, y: 2 },
        exit: floor.exit || { x: COLS - 3, y: ROWS - 3 },
        monsters: Array.isArray(floor.monsters) ? floor.monsters.map((sm) => monsterFromServer(sm)) : [],
        chests: Array.isArray(floor.chests) ? floor.chests.map((ch) => ({ id: ch.id, x: ch.x, y: ch.y, opened: !!ch.opened, reward: ch.reward })) : [],
      };
    });
    if (st.mode === "dungeon") {
      const current = st.dungeonFloors[(st.dungeonLevel || 1) - 1];
      if (current) {
        st.dungeon = current;
        st.map = current.map;
        st.monsters = current.monsters;
        st.chests = current.chests;
      }
    }
  }
  if (st.mode === "field" && Array.isArray(msg.fieldMonsters)) { const prev = new Map((st.monsters||[]).map(m=>[String(m.id),m])); st.field.monsters = msg.fieldMonsters.map(sm=>monsterFromServer(sm, prev.get(String(sm.id)))); st.monsters = st.field.monsters; }
  if (st.mode === "dungeon" && !Array.isArray(msg.dungeonFloors)) { if (Array.isArray(msg.dungeonMap)) { st.map = msg.dungeonMap; if (!st.dungeon) st.dungeon = {}; st.dungeon.map = msg.dungeonMap; } if (Array.isArray(msg.dungeonMonsters)) { const prev = new Map((st.monsters||[]).map(m=>[String(m.id),m])); st.monsters = msg.dungeonMonsters.map(sm=>monsterFromServer(sm, prev.get(String(sm.id)))); if (!st.dungeon) st.dungeon = {}; st.dungeon.monsters = st.monsters; } }
  if (Array.isArray(msg.fieldChests) && st.mode === "field") { st.field.chests = msg.fieldChests.map(ch=>({id:ch.id,x:ch.x,y:ch.y,opened:!!ch.opened,reward:ch.reward})); st.chests = st.field.chests; }
  if (Array.isArray(msg.dungeonChests) && st.mode === "dungeon" && !Array.isArray(msg.dungeonFloors)) { st.chests = msg.dungeonChests.map(ch=>({id:ch.id,x:ch.x,y:ch.y,opened:!!ch.opened,reward:ch.reward})); if (!st.dungeon) st.dungeon = {}; st.dungeon.chests = st.chests; }
}
function sendHitMonster(m, dmg) { if (!m || !m.serverOwned || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return false; wsRef.current.send(JSON.stringify({ type: "hitMonster", id: m.id, dmg: Math.max(1, Math.round(dmg || 1)) })); return true; }
function syncMonsterState(m) { const before = m?._lastHp ?? m?.maxHp ?? 1; const dmg = Math.max(1, Math.round(before - (m?.hp ?? before)) || 1); if (sendHitMonster(m,dmg) && m) m.hp = Math.max(1,before); }
function syncChestOpen(ch) { if (!ch || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return false; wsRef.current.send(JSON.stringify({ type: "openChest", id: ch.id })); return true; }
// SERVER_AUTHORITATIVE_WORLD_HELPERS
function applyAOE(cx, cy, radius, dmg, color, opts = {}) {
  const s = stateRef.current;
  if (!s) return;
  const p = s.player;

  let hit = false;
  s.monsters.forEach((m) => {
    if (!m.alive) return;
    const d = dist(cx, cy, m.x, m.y);
    if (d < radius) {
      hit = true;
      const crit = p.buffs.critUp > 0 && Math.random() < 0.22;
      const base = crit ? dmg * 1.6 : dmg;
      const real = Math.max(1, Math.round(base) - m.def);
      m.hp -= real;
      m.hurt = 12;
          syncMonsterState(m);
          // SERVER_AUTHORITATIVE_HIT_SEND_PATCH
      if (opts.slow) m.slow = 120;
      spawnFloatingText(s, m.x, m.y - 24, `${crit ? "CRIT " : ""}-${real}`, crit ? "#f97316" : color);
      spawnParticles(s, m.x, m.y, color, 10);
          sendSkillFxFix31(m, color, "skill"); // FIX31_GENERIC_COLOR_SKILL_FX
      syncMonsterState(m);
          // ONLINE_MONSTER_SYNC_AFTER_HIT_V1
          syncMonsterState(m);
      // ONLINE_MONSTER_SYNC_AFTER_HIT_V1
      if (m.hp <= 0) { if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) m.hp = 1; else killMonster(m); }
    }
  });

  // ring
  for (let i = 0; i < 18; i++) {
    const a = (Math.PI * 2 * i) / 18;
    spawnParticles(s, cx + Math.cos(a) * radius * 0.6, cy + Math.sin(a) * radius * 0.6, color, 1);
  }

  if (!hit) spawnFloatingText(s, cx, cy - 40, "ミス！", "#94a3b8");
}


function addItemToInventory(s, item, qty = 1) {
  const ex = s.inventory.find((i) => i.name === item.name);
  if (ex) ex.qty += qty;
  else s.inventory.push({ ...item, qty });
}

function updateChests() {
  const s = stateRef.current;
  if (!s || !s.chests) return;
  const p = s.player;
  s.chests.forEach((ch) => {
    if (ch.opened) return;
    if (dist(p.x, p.y, ch.x, ch.y) < TILE * 0.75) {
      if (syncChestOpen(ch)) { ch.opened = true; } else { ch.opened = true; }
      // SERVER_FIELD_CHEST_REQUEST_V3
      // ONLINE_CHEST_SYNC_ON_OPEN_V1
      if (ch.reward.kind === "gold") {
        p.gold += ch.reward.gold;
        spawnFloatingText(s, ch.x, ch.y - 24, "+" + ch.reward.gold + "G", "#ffd700");
      } else {
        addItemToInventory(s, ch.reward.item, ch.reward.item.qty || 1);
        spawnFloatingText(s, ch.x, ch.y - 24, ch.reward.item.name + "入手!", "#4ade80");
      }
      spawnParticles(s, ch.x, ch.y, "#ffd700", 18);
      !mute && sfxRef.current?.play("coin");
    }
  });
}


function equipWeaponFix22(item) {
  const st = stateRef.current;
  if (!st || !item || item.type !== "weapon") return;
  const p = st.player;
  // FIX28_WEAPON_CLASS_REQ
  if (item.classReq && p.class !== item.classReq) {
    const label = { warrior: "戦士", mage: "魔法使い", archer: "狩人", rogue: "盗賊" }[item.classReq] || item.classReq;
    spawnFloatingText(st, p.x, p.y - 45, label + "専用装備!", "#f87171");
    return;
  }
  const oldAtk = p.weapon?.atk || 0;
  p.atk = Math.max(1, p.atk - oldAtk + (item.atk || 0));
  p.weapon = { name: item.name, icon: item.icon, atk: item.atk || 0, rarity: item.rarity || "common" };
  spawnFloatingText(st, p.x, p.y - 45, item.name + " 装備! ATK+" + (item.atk || 0), "#fbbf24");
  spawnParticles(st, p.x, p.y, "#fbbf24", 14);
}

function addInventoryItemFix22(st, item, qty = 1) {
  if (!st || !item) return;
  if (item.type === "weapon") {
    const exists = st.inventory.find((i) => i.type === "weapon" && i.name === item.name);
    if (!exists) st.inventory.push({ ...item, qty: 1 });
    else spawnFloatingText(st, st.player.x, st.player.y - 45, item.name + " は所持済み", "#94a3b8");
    return;
  }
  const ex = st.inventory.find((i) => i.name === item.name && i.type !== "weapon");
  if (ex) ex.qty += qty;
  else st.inventory.push({ ...item, qty });
}

function useItem(idx) {
  const s = stateRef.current;
  if (!s) return;
  const item = s.inventory[idx];
  if (!item || item.qty <= 0) return;
  const p = s.player;

  // FIX22_USEITEM_WEAPON
  if (item.type === "weapon") {
    equipWeaponFix22(item);
    return;
  }

  if (item.effect.hp) p.hp = Math.min(p.maxHp, p.hp + item.effect.hp);
  if (item.effect.mp) p.mp = Math.min(p.maxMp, p.mp + item.effect.mp);
  item.qty--;

  spawnFloatingText(s, p.x, p.y - 40, `${item.name}使用！`, "#4ade80");
  spawnParticles(s, p.x, p.y, "#4ade80", 10);

  if (item.qty === 0) s.inventory.splice(idx, 1);
}

function buyItem(item) {
  const s = stateRef.current;
  if (!s) return;
  const p = s.player;

  if (!p.inShop) {
    spawnFloatingText(s, p.x, p.y - 40, "建物に入ってね", "#94a3b8");
    return;
  }
  if (p.gold < item.price) {
    spawnFloatingText(s, p.x, p.y - 40, "お金が足りない", "#ef4444");
    return;
  }

  p.gold -= item.price;
  const ex = s.inventory.find((i) => i.name === item.name);
  if (ex) ex.qty++;
  else s.inventory.push({ ...item, qty: 1 });

  spawnFloatingText(s, p.x, p.y - 40, `${item.name}購入！`, "#ffd700");
  !mute && sfxRef.current?.play("coin");
}

function dungeonFloorFromServer(level) {
  const floor = (stateRef.current?.serverWorld?.dungeonFloors || []).find((f) => Number(f.floor) === Number(level));
  if (!floor) return null;
  return {
    floor: level,
    map: floor.map,
    entry: floor.entry || { x: 2, y: 2 },
    exit: floor.exit || { x: COLS - 3, y: ROWS - 3 },
    monsters: Array.isArray(floor.monsters) ? floor.monsters.map((sm) => monsterFromServer(sm)) : [],
    chests: Array.isArray(floor.chests) ? floor.chests.map((ch) => ({ id: ch.id, x: ch.x, y: ch.y, opened: !!ch.opened, reward: ch.reward })) : [],
  };
}

function ensureDungeonFloor(level) {
  const s = stateRef.current;
  if (!s) return null;
  const serverFloor = dungeonFloorFromServer(level);
  if (serverFloor) {
    s.dungeonFloors[level - 1] = serverFloor;
    return serverFloor;
  }
  if (!s.dungeonFloors[level - 1]) s.dungeonFloors[level - 1] = createDungeonFloor(level);
  return s.dungeonFloors[level - 1];
}

function loadDungeonFloor(level, spawn = "entry") {
  const s = stateRef.current;
  if (!s) return;
  const floor = ensureDungeonFloor(level);
  if (!floor) return;

  s.mode = "dungeon";
  s.dungeon = floor;
  s.dungeonLevel = level;
  s.map = floor.map;
  s.monsters = floor.monsters;
  s.chests = floor.chests || [];

  const point = spawn === "exit" ? floor.exit : floor.entry;
  const { x, y } = point;
  s.player.x = x * TILE + TILE / 2;
  s.player.y = y * TILE + TILE / 2;

  s.chat.push({ from: "システム", text: `ダンジョン ${level}階へ移動した！` });
  if (s.chat.length > 30) s.chat.shift();
}

function enterDungeon() {
  loadDungeonFloor(1, "entry");
}

function descendDungeon() {
  const s = stateRef.current;
  if (!s) return;
  const next = (s.dungeonLevel || 1) + 1;
  if (next > MAX_DUNGEON_FLOORS) {
    spawnFloatingText(s, s.player.x, s.player.y - 40, "最深部だ", "#fbbf24");
    return;
  }
  loadDungeonFloor(next, "entry");
}

function ascendDungeon() {
  const s = stateRef.current;
  if (!s) return;
  const current = s.dungeonLevel || 1;
  if (current <= 1) exitDungeon();
  else loadDungeonFloor(current - 1, "exit");
}

function exitDungeon() {
  const s = stateRef.current;
  if (!s) return;

  s.mode = "field";
  s.dungeonLevel = 0;
  s.map = s.field.map;
  s.monsters = s.field.monsters;
  s.chests = s.field.chests || [];

  s.player.x = 24 * TILE + TILE / 2;
  s.player.y = 17 * TILE + TILE / 2;

  s.chat.push({ from: "システム", text: "拠点へ戻った。" });
  if (s.chat.length > 30) s.chat.shift();
}

function sendChat(msg) {
  const s = stateRef.current;
  if (!s) return;
  const t = msg.trim();
  if (!t) return;
  s.chat.push({ from: s.player.name, text: t });
  if (s.chat.length > 30) s.chat.shift();
  // ONLINE_SYNC_SEND_CHAT
  if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
    wsRef.current.send(JSON.stringify({ type: "chat", from: s.player.name, text: t }));
  }
}

// ===== render =====
function render(ctx) {
  const s = stateRef.current;
  if (!s) return;
  const p = s.player;
  const cam = s.camera;

  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, BASE_W, BASE_H);

  if (s.mode === "dungeon") {
    ctx.fillStyle = "#05070f";
    ctx.fillRect(0, 0, BASE_W, BASE_H);
  }

  const startCol = Math.floor(cam.x / TILE);
  const startRow = Math.floor(cam.y / TILE);
  const endCol = Math.min(COLS, startCol + VIEW_COLS + 2);
  const endRow = Math.min(ROWS, startRow + VIEW_ROWS + 2);

  for (let r = startRow; r < endRow; r++) {
    for (let c = startCol; c < endCol; c++) {
      const tt = s.map[r][c];
      const sx = c * TILE - cam.x;
      const sy = r * TILE - cam.y;
      ctx.fillStyle = tileColor(tt, r, c);
      ctx.fillRect(sx, sy, TILE, TILE);
      // VFX_ENHANCED_TILES
      drawEnhancedTile(ctx, tt, sx, sy, r, c, s.tick, s.map);

      if (tt === TILE_TYPES.WATER) {
        const wave = Math.sin(s.tick * 0.05 + r + c) * 3;
        ctx.fillStyle = "rgba(255,255,255,0.10)";
        ctx.fillRect(sx + 4 + wave, sy + 14, TILE - 10, 3);
        ctx.fillRect(sx + 6 - wave, sy + 28, TILE - 14, 3);
      }
      if (tt === TILE_TYPES.GRASS && (r + c) % 5 === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.05)";
        ctx.fillRect(sx + 6, sy + 10, 2, 8);
        ctx.fillRect(sx + 12, sy + 8, 2, 10);
      }
      if (tt === TILE_TYPES.DUNGEON_ENTRANCE) {
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        ctx.beginPath();
        ctx.arc(sx + TILE / 2, sy + TILE / 2, TILE / 2 - 4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (tt === TILE_TYPES.DOOR) {
        ctx.fillStyle = "rgba(255,215,0,0.18)";
        ctx.fillRect(sx + 6, sy + 6, TILE - 12, TILE - 12);
      }
      if (tt === TILE_TYPES.STAIRS_UP || tt === TILE_TYPES.STAIRS_DOWN) {
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        ctx.fillRect(sx + 8, sy + 8, TILE - 16, TILE - 16);
        ctx.font = "16px 'Noto Sans JP', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.fillText(tt === TILE_TYPES.STAIRS_UP ? "⬆" : "⬇", sx + TILE / 2, sy + TILE / 2);
      }
    }
  }


  // VFX_CHESTS_RENDER
  if (s.chests) {
    s.chests.forEach((ch) => {
      const x = ch.x - cam.x;
      const y = ch.y - cam.y;
      if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(x, y + 13, 17, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ch.opened ? "#6b7280" : "#b45309";
      ctx.fillRect(x - 14, y - 8, 28, 20);
      ctx.fillStyle = ch.opened ? "#9ca3af" : "#f59e0b";
      ctx.fillRect(x - 14, y - 13, 28, 8);
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 14, y - 13, 28, 28);
      if (!ch.opened) {
        ctx.fillStyle = "#fde68a";
        ctx.fillRect(x - 3, y - 2, 6, 7);
      }
    });
  }


  // FIX14_CHEST_RENDER
  if (s.chests) {
    s.chests.forEach((ch) => {
      const x = ch.x - cam.x, y = ch.y - cam.y;
      if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
      ctx.fillStyle = "rgba(0,0,0,0.28)"; ctx.beginPath(); ctx.ellipse(x, y + 13, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ch.opened ? "#6b7280" : "#b45309"; ctx.fillRect(x - 14, y - 8, 28, 20);
      ctx.fillStyle = ch.opened ? "#9ca3af" : "#f59e0b"; ctx.fillRect(x - 14, y - 13, 28, 8);
      ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 2; ctx.strokeRect(x - 14, y - 13, 28, 28);
      if (!ch.opened) { ctx.fillStyle = "#fde68a"; ctx.fillRect(x - 3, y - 2, 6, 7); }
    });
  }


  // FIX15_CHEST_RENDER
  const chestListFix15 = s.chests || s.field?.chests || [];
  if (chestListFix15.length) {
    chestListFix15.forEach((ch) => {
      const x = ch.x - cam.x, y = ch.y - cam.y;
      if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
      ctx.fillStyle = "rgba(0,0,0,0.30)"; ctx.beginPath(); ctx.ellipse(x, y + 13, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ch.opened ? "#6b7280" : "#b45309"; ctx.fillRect(x - 14, y - 8, 28, 20);
      ctx.fillStyle = ch.opened ? "#9ca3af" : "#f59e0b"; ctx.fillRect(x - 14, y - 13, 28, 8);
      ctx.strokeStyle = "rgba(0,0,0,0.55)"; ctx.lineWidth = 2; ctx.strokeRect(x - 14, y - 13, 28, 28);
      if (!ch.opened) { ctx.fillStyle = "#fde68a"; ctx.fillRect(x - 3, y - 2, 6, 7); }
    });
  }

  // projectiles
  s.projectiles.forEach((pr) => {
    const x = pr.x - cam.x;
    const y = pr.y - cam.y;
    ctx.globalAlpha = pr.alpha;
    ctx.fillStyle = pr.color;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  // FIX45_REMOTE_PROJECTILE_RENDER
  (s.remoteProjectiles || []).forEach((rp) => {
    const x = rp.x - cam.x;
    const y = rp.y - cam.y;
    if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0.25, rp.alpha || 1);
    ctx.fillStyle = rp.color || "#fbbf24";
    ctx.beginPath();
    ctx.arc(x, y, rp.size || 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });


  // monsters
  s.monsters.forEach((m) => {
    if (!m.alive) return;
    const x = m.x - cam.x;
    const y = m.y - cam.y;
    const sz = TILE * m.size;
    const monsterPhase = typeof m.id === "number" ? m.id : String(m.id || "").split("").reduce((a, ch) => a + ch.charCodeAt(0), 0);
    const bob = Math.sin(s.tick * 0.08 + monsterPhase) * 2;

    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.ellipse(x, y + sz * 0.35, sz * 0.42, sz * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    // FIX15_ENEMY_BODY_AFTER_SHADOW
    drawEnemyBodyAndHpFix15(ctx, m, x, y + bob - sz * 0.08, sz, s.tick);
    // FIX20_DRAGON_FACE_OVERLAY
    if ((m.family || "") === "dragon") drawDragonFaceFix20(ctx, x, y + bob - sz * 0.08, sz);
});

  // other players
  s.otherPlayers.forEach((op) => {
    const x = op.x - cam.x;
    const y = op.y - cam.y;
    if (op.dead) {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(x, y + 9, 17, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fb7185";
      ctx.font = "bold 18px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("DOWN", x, y + 4);
    } else {
      drawSprite12(ctx, x, y, 3, op.dir ?? DIR.DOWN, op.animFrame ?? 0, classPalette(op.class));
      drawName(ctx, x, y, op.name, op.level, false);
    }
  });


  // ONLINE_SYNC_RENDER_REMOTE_PLAYERS_V2
  Object.values(remotePlayersRef.current || {}).forEach((op) => {
    // FIX21_REMOTE_MODE_FILTER
    if ((op.mode || "field") !== (s.mode || "field")) return;
    if (s.mode === "dungeon" && (op.dungeonLevel || 1) !== (s.dungeonLevel || 1)) return;
    const x = op.x - cam.x;
    const y = op.y - cam.y;
    if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
    if (op.dead) {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(x, y + 9, 17, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fb7185";
      ctx.font = "bold 18px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("DOWN", x, y + 4);
    } else {
      drawSprite12(ctx, x, y, 3, op.dir ?? DIR.DOWN, op.animFrame ?? 0, classPalette(op.class || "warrior"));
      drawName(ctx, x, y, op.name || "Player", op.level || 1, false);
    }
  });

  // player
  const px = p.x - cam.x;
  const py = p.y - cam.y;
  const blink = p.invincible === 0 || p.invincible % 6 < 3;
  if (p.dead) {
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(px, py + 10, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fb7185";
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("DOWN", px, py + 4);
    drawName(ctx, px, py, p.name, p.level, true);
  } else if (blink) {
    drawSprite12(ctx, px, py, 3, p.dir, p.animFrame, classPalette(p.class));
    drawName(ctx, px, py, p.name, p.level, true);
  }

  // particles
  s.particles.forEach((pt) => {
    const x = pt.x - cam.x;
    const y = pt.y - cam.y;
    ctx.globalAlpha = pt.alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(x, y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  // floating texts
  s.floatingTexts.forEach((ft) => {
    const x = ft.x - cam.x;
    const y = ft.y - cam.y;
    ctx.globalAlpha = ft.alpha;
    ctx.font = "bold 16px 'Noto Sans JP', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = ft.color;
    ctx.strokeStyle = "rgba(0,0,0,0.7)";
    ctx.lineWidth = 3;
    ctx.strokeText(ft.text, x, y);
    ctx.fillText(ft.text, x, y);
    ctx.globalAlpha = 1;
  });

  if (p.inTown && s.mode === "field") {
    ctx.fillStyle = "rgba(255,215,0,0.06)";
    ctx.fillRect(0, 0, BASE_W, BASE_H);
  }
}

function drawName(ctx, x, y, name, level, isPlayer) {
  ctx.font = `bold ${isPlayer ? 13 : 11}px 'Noto Sans JP', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = isPlayer ? "#fff" : "#e2e8f0";
  ctx.strokeStyle = "rgba(0,0,0,0.9)";
  ctx.lineWidth = 3;
  const text = `Lv${level} ${name}`;
  ctx.strokeText(text, x, y - TILE * 0.8);
  ctx.fillText(text, x, y - TILE * 0.8);
}

function renderMiniMap() {
  const s = stateRef.current;
  const cv = miniRef.current;
  if (!s || !cv) return;
  const ctx = cv.getContext("2d");
  const w = cv.width, h = cv.height;

  ctx.clearRect(0, 0, w, h);
  const px = w / COLS;
  const py = h / ROWS;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    ctx.fillStyle = tileColor(s.map[r][c], r, c);
    ctx.fillRect(c * px, r * py, px, py);
  }

  // VFX_CHESTS_MINIMAP
  if (s.chests) {
    ctx.fillStyle = "rgba(251,191,36,0.9)";
    s.chests.forEach((ch) => { if (!ch.opened) ctx.fillRect((ch.x / (COLS * TILE)) * w - 1, (ch.y / (ROWS * TILE)) * h - 1, 3, 3); });
  }
  ctx.fillStyle = "rgba(239,68,68,0.85)";
  s.monsters.forEach((m) => { if (m.alive) ctx.fillRect((m.x / (COLS * TILE)) * w - 1, (m.y / (ROWS * TILE)) * h - 1, 2, 2); });
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.arc((s.player.x / (COLS * TILE)) * w, (s.player.y / (ROWS * TILE)) * h, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, w, h);
}


function mobileAttackCdInfoFix62(ui) {
  const now = Date.now();
  const readyAt = Number(ui?.basicAttackReadyAt || 0);
  const cdMs = (typeof BASIC_ATTACK_CD_MS_FIX60 !== "undefined" ? BASIC_ATTACK_CD_MS_FIX60 : 320);
  const remainMs = Math.max(0, readyAt - now);
  return { active: remainMs > 0, text: remainMs > 0 ? (remainMs / 1000).toFixed(1) + "s" : "OK", ratio: remainMs > 0 ? remainMs / cdMs : 0 };
}
function mobileSkillCdInfoFix62(ui, idx) {
  const sk = ui?.skills?.[idx];
  const cd = Math.max(0, Number(sk?.cd || 0));
  const maxCd = Math.max(1, Number(sk?.maxCd || sk?.cooldown || sk?.cooldownMax || sk?.baseCd || sk?.cdMax || sk?.cd || 1));
  return { active: cd > 0, text: cd > 0 ? Math.ceil(cd / 60) + "s" : "OK", ratio: cd > 0 ? cd / maxCd : 0 };
}
function MobileCdBarFix62({ info, color = "#fbbf24" }) {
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

// ===== UI return =====
if (screen === "title") {
  return (
    <div style={{ width: "100vw", height: "100vh", display: "grid", placeItems: "center", background: "#050816", color: "#fff" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 56, marginBottom: 10 }}>⚔️🌍🗺️</div>
        <h1 style={{ margin: 0, fontWeight: 900, letterSpacing: "0.08em" }}>ETERNAL QUEST</h1>
        <p style={{ color: "#94a3b8", marginTop: 10 }}>移動 WASD/矢印｜攻撃 Space｜スキル 1〜4</p>
        {savedGame?.class && (
          <button
            onClick={() => {
              setPlayerName(savedGame.playerName || "勇者");
              setNameDraft(savedGame.playerName || "勇者");
              setSelectedClass(savedGame.class);
              initGame(savedGame.class, savedGame);
              setScreen("game");
            }}
            style={{ ...btnStyle("#22c55e"), marginRight: 8 }}
          >
            続きから Lv{savedGame.player?.level || 1}
          </button>
        )}
        <button onClick={() => setScreen("charselect")} style={btnStyle("#7c3aed")}>スタート</button>
      </div>
    </div>
  );
}

if (screen === "charselect") {
  return (
    <div style={{ width: "100vw", height: "100vh", display: "grid", placeItems: "center", background: "linear-gradient(160deg,#0f0f2a,#1a1040)", color: "#fff" }}>
      <div style={{ width: "min(900px,95vw)" }}>
        <h2 style={{ margin: "0 0 10px", fontWeight: 900 }}>キャラクター作成</h2>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
          <label style={{ color: "#94a3b8" }}>名前：</label>
          <input value={playerName} onChange={(e) => { setPlayerName(e.target.value); setNameDraft(e.target.value); }} style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.08)", color: "#fff" }} />
          <button onClick={() => setMute((v) => !v)} style={btnStyle("rgba(255,255,255,0.08)", true)}>{mute ? "🔇" : "🔊"} 効果音</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12 }}>
          {classKeys.map((k) => {
            const cls = CLASSES[k];
            const sel = selectedClass === k;
            return (
              <div key={k} onClick={() => setSelectedClass(k)} style={{ cursor: "pointer", padding: 14, borderRadius: 14, border: sel ? `2px solid ${cls.color}` : "1px solid rgba(255,255,255,0.12)", background: sel ? `linear-gradient(135deg, ${cls.color}55, ${cls.color}22)` : "rgba(255,255,255,0.06)" }}>
                <div style={{ fontSize: 28, fontWeight: 900 }}>{cls.icon} {cls.name}</div>
                <div style={{ marginTop: 6, fontSize: 12, color: "#94a3b8" }}>HP {cls.hp} / MP {cls.mp} / ATK {cls.atk} / DEF {cls.def} / SPD {cls.spd}</div>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
          <button onClick={() => setScreen("title")} style={btnStyle("rgba(255,255,255,0.08)", true)}>戻る</button>
          <button disabled={!selectedClass} onClick={() => { initGame(selectedClass); setScreen("game"); }} style={{ ...btnStyle(selectedClass ? CLASSES[selectedClass].color : "#333"), opacity: selectedClass ? 1 : 0.6, cursor: selectedClass ? "pointer" : "not-allowed" }}>冒険開始！</button>
        </div>
      </div>
    </div>
  );
}

if (screen === "gameover") {
  return (
    <div style={{ width: "100vw", height: "100vh", display: "grid", placeItems: "center", background: "radial-gradient(circle at 50% 40%, #2b0a12, #06020a 70%)", color: "#fff" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 64, marginBottom: 10 }}>☠️</div>
        <h2 style={{ margin: 0, fontSize: 40, color: "#fb7185", letterSpacing: "0.1em" }}>GAME OVER</h2>
        <div style={{ color: "#94a3b8", marginTop: 10 }}>リトライしてね</div>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 14 }}>
          <button onClick={() => {
            const save = loadSavedGame();
            const cls = save?.class || selectedClass || "warrior";
            if (save?.playerName) { setPlayerName(save.playerName); setNameDraft(save.playerName); }
            setSelectedClass(cls);
            initGame(cls, save);
            setScreen("game");
          }} style={btnStyle("#ef4444")}>セーブ地点から復活</button>
          <button onClick={() => setScreen("title")} style={btnStyle("rgba(255,255,255,0.08)", true)}>タイトル</button>
        </div>
      </div>
    </div>
  );
}

// GAME
return (
  <div style={{ width: "100vw", height: "100vh", display: "flex", background: "#000", overflow: "hidden", fontFamily: "'Noto Sans JP', sans-serif", color: "#e2e8f0" }}>
    <div style={{ position: "relative", padding: 10 }}>
      <div style={{ position: "relative", width: BASE_W * view.scale, height: BASE_H * view.scale }}>
        <canvas ref={canvasRef} style={{ width: BASE_W * view.scale, height: BASE_H * view.scale, imageRendering: "pixelated", display: "block", background: "#000", borderRadius: 12, boxShadow: "0 12px 40px rgba(0,0,0,0.35)" }} />
        <canvas ref={miniRef} width={150} height={110} style={{ position: "absolute", top: 10, left: 10, borderRadius: 10, background: "rgba(0,0,0,0.35)", boxShadow: "0 10px 30px rgba(0,0,0,0.35)", border: "1px solid rgba(255,255,255,0.18)" }} />
      </div>
      <div style={{ color: "#94a3b8", fontSize: 11, marginTop: 6 }}>移動: WASD/矢印 ｜ 攻撃: Space ｜ スキル: 1〜4</div>
    </div>

{/* MOBILE_CHAT_COLLAPSE_FIX26 */}
{ui && (
  <details
    style={{
      position: "fixed",
      left: 10,
      bottom: 198,
      zIndex: 10000,
      display: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "block" : "none",
      color: "#fff",
      fontFamily: "'Noto Sans JP', sans-serif",
    }}
  >
    <summary
      style={{
        listStyle: "none",
        width: 42,
        height: 34,
        borderRadius: 14,
        display: "grid",
        placeItems: "center",
        background: "rgba(124,58,237,0.88)",
        border: "1px solid rgba(255,255,255,0.22)",
        boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
        fontWeight: 900,
        fontSize: 18,
      }}
    >💬</summary>
    <div
      style={{
        width: "min(320px, 86vw)",
        marginBottom: 6,
        padding: 8,
        borderRadius: 12,
        background: "rgba(0,0,0,0.68)",
        border: "1px solid rgba(255,255,255,0.16)",
        backdropFilter: "blur(6px)",
      }}
    >
      <div style={{ maxHeight: 72, overflowY: "auto", fontSize: 11, marginBottom: 6 }}>
        {(ui.chat || []).slice(-4).map((c, i) => (
          <div key={i}><span style={{ color: "#93c5fd", fontWeight: 900 }}>{c.from}:</span> <span>{c.text}</span></div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 5 }}>
        <input
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { sendChat(chatInput); setChatInput(""); } }}
          placeholder="チャット..."
          style={{ flex: 1, minWidth: 0, padding: "7px 9px", borderRadius: 9, border: "1px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.10)", color: "#fff", fontSize: 12 }}
        />
        <button
          onPointerDown={(e) => { e.preventDefault(); sendChat(chatInput); setChatInput(""); }}
          style={{ padding: "7px 10px", borderRadius: 9, border: "none", background: "#7c3aed", color: "#fff", fontSize: 12, fontWeight: 900 }}
        >送</button>
      </div>
    </div>
  </details>
)}

{/* MOBILE_STATUS_HUD */}
{ui && (
  <div
    style={{
      position: "fixed",
      left: 10,
      right: 10,
      bottom: ui.inShop ? 250 : 234,
      zIndex: 9998,
      display: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "block" : "none",
      padding: "6px 9px",
      borderRadius: 14,
      background: "rgba(0,0,0,0.52)",
      border: "1px solid rgba(255,255,255,0.16)",
      color: "#fff",
      backdropFilter: "blur(6px)",
      fontFamily: "'Noto Sans JP', sans-serif",
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 900, marginBottom: 4 }}>
      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Lv{ui.level} {playerName}</span>
      {ui.weapon && <span style={{ color: "#fbbf24", whiteSpace: "nowrap" }}>{ui.weapon.icon} +{ui.weapon.atk}</span>}
      <span style={{ marginLeft: "auto", color: "#ffd700", whiteSpace: "nowrap" }}>{"\uD83D\uDCB0"}{ui.gold}G</span>
    </div>
    {[
      ["HP", ui.hp, ui.maxHp, ui.hp / ui.maxHp > 0.5 ? "#4ade80" : ui.hp / ui.maxHp > 0.25 ? "#fbbf24" : "#ef4444"],
      ["MP", ui.mp, ui.maxMp, "#818cf8"],
      ["EXP", ui.exp, ui.expToNext, "#f97316"],
    ].map(([label, cur, max, color]) => (
      <div key={label} style={{ display: "grid", gridTemplateColumns: "32px 1fr 42px", alignItems: "center", gap: 5, margin: "2px 0", fontSize: 10 }}>
        <span style={{ color: "#cbd5e1", fontWeight: 800 }}>{label}</span>
        <div style={{ height: 7, borderRadius: 999, background: "rgba(255,255,255,0.10)", overflow: "hidden" }}>
          <div style={{ width: Math.max(0, Math.min(100, (cur / (max || 1)) * 100)) + "%", height: "100%", background: color, borderRadius: 999 }} />
        </div>
        <span style={{ textAlign: "right", color: "#cbd5e1" }}>{cur}/{max}</span>
      </div>
    ))}
    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4, pointerEvents: "auto", overflowX: "auto" }}>
      {(ui.inventory || []).map((it, i) => (
        <button key={i} onPointerDown={(e) => { e.preventDefault(); useItem(i); }} style={{ minWidth: 34, height: 34, borderRadius: 10, border: "1px solid rgba(255,255,255,0.16)", background: it.type === "weapon" ? (it.rarity === "legendary" ? "rgba(249,115,22,0.26)" : it.rarity === "rare" ? "rgba(59,130,246,0.22)" : "rgba(251,191,36,0.14)") : "rgba(255,255,255,0.09)", /* FIX28_WEAPON_RARITY_BADGE */ color: "#fff", fontSize: 17, position: "relative" }} title={it.name}>
          {it.icon}<span style={{ position: "absolute", right: 3, bottom: 1, fontSize: 9, color: "#ffd700", fontWeight: 900 }}>{it.type === "weapon" ? "+" + it.atk : "x" + it.qty}</span>
        </button>
      ))}
      <span style={{ marginLeft: "auto", fontSize: 10, color: onlineStatus === "online" ? "#4ade80" : "#94a3b8", whiteSpace: "nowrap" }}>ONLINE: {onlineStatus}</span>
    </div>
    {ui.inShop && (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginTop: 6, pointerEvents: "auto" }}>
        {ITEM_TYPES.map((it, i) => (
          <button key={i} onPointerDown={(e) => { e.preventDefault(); buyItem(it); }} style={{ minHeight: 34, borderRadius: 10, border: "1px solid rgba(255,215,0,0.25)", background: "rgba(255,215,0,0.10)", color: "#fff", fontSize: 11, fontWeight: 900 }}>
            <span style={{ fontSize: 15 }}>{it.icon}</span> {it.price}G
          </button>
        ))}
      </div>
    )}
  </div>
)}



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
    <button style={{ ...mobileActionBtnStyle(), gridColumn: "1 / span 2", background: "rgba(239,68,68,0.82)", height: 58, padding: "6px 7px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }} onPointerDown={(e) => { e.preventDefault(); basicAttack(); }}>
      {/* FIX63_MOBILE_ATK_CD_BUTTON */}
      <div style={{ fontSize: 13, lineHeight: "14px" }}>ATK</div>
      <MobileCdBarFix62 info={mobileAttackCdInfoFix62(ui)} color="#f87171" />
    </button>
    <button style={{ ...mobileActionBtnStyle(), height: 58, padding: "6px 7px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }} onPointerDown={(e) => { e.preventDefault(); useSkill(0); }}>
      {/* FIX63_MOBILE_S1_CD_BUTTON */}
      <div style={{ fontSize: 13, lineHeight: "14px" }}>S1</div>
      <MobileCdBarFix62 info={mobileSkillCdInfoFix62(ui, 0)} color={ui?.skills?.[0]?.color || "#a78bfa"} />
    </button>
    <button style={{ ...mobileActionBtnStyle(), height: 58, padding: "6px 7px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }} onPointerDown={(e) => { e.preventDefault(); useSkill(1); }}>
      {/* FIX63_MOBILE_S2_CD_BUTTON */}
      <div style={{ fontSize: 13, lineHeight: "14px" }}>S2</div>
      <MobileCdBarFix62 info={mobileSkillCdInfoFix62(ui, 1)} color={ui?.skills?.[1]?.color || "#a78bfa"} />
    </button>
    <button style={{ ...mobileActionBtnStyle(), height: 58, padding: "6px 7px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }} onPointerDown={(e) => { e.preventDefault(); useSkill(2); }}>
      {/* FIX63_MOBILE_S3_CD_BUTTON */}
      <div style={{ fontSize: 13, lineHeight: "14px" }}>S3</div>
      <MobileCdBarFix62 info={mobileSkillCdInfoFix62(ui, 2)} color={ui?.skills?.[2]?.color || "#a78bfa"} />
    </button>
    <button style={{ ...mobileActionBtnStyle(), height: 58, padding: "6px 7px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }} onPointerDown={(e) => { e.preventDefault(); useSkill(3); }}>
      {/* FIX63_MOBILE_S4_CD_BUTTON */}
      <div style={{ fontSize: 13, lineHeight: "14px" }}>S4</div>
      <MobileCdBarFix62 info={mobileSkillCdInfoFix62(ui, 3)} color={ui?.skills?.[3]?.color || "#a78bfa"} />
    </button>
  </div>
</div>

<div ref={panelRef} style={{ width: 320, height: "100vh", overflowY: "auto", padding: 12, background: "rgba(5,5,20,0.95)", borderLeft: "1px solid rgba(255,255,255,0.08)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}><div style={{ fontWeight: 900 }}>{playerName}</div>{ui && <div style={{ marginLeft: "auto", color: "#ffd700", fontWeight: 900 }}>{"\uD83D\uDCB0"}{ui.gold}G</div>}</div>
        <button onClick={() => setMute((v) => !v)} style={btnStyle("rgba(255,255,255,0.08)", true)}>{mute ? "🔇" : "🔊"}</button>
      </div>
      {ui && (
        <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: 12, marginBottom: 10 }}>
          <div style={{ fontSize: 11, color: "#64748b", marginBottom: 8 }}>名前変更</div>
          <div style={{ display: "flex", gap: 6 }}>
            <input
              value={nameDraft}
              maxLength={16}
              onChange={(e) => setNameDraft(e.target.value)}
              onFocus={() => { keysRef.current = {}; }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") { e.preventDefault(); applyPlayerName(); }
              }}
              placeholder="名前"
              style={{ flex: 1, minWidth: 0, padding: "8px 10px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.06)", color: "#fff" }}
            />
            <button onClick={() => applyPlayerName()} style={btnStyle("#2563eb")}>変更</button>
          </div>
        </div>
      )}
      <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: 12, marginBottom: 10 }}>
        <div style={{ color: "#94a3b8", fontSize: 12 }}>{ui ? (
  <>
    <BarUI
      label="HP"
      cur={ui.hp}
      max={ui.maxHp}
      color={ui.hp / ui.maxHp > 0.5 ? "#4ade80" : ui.hp / ui.maxHp > 0.25 ? "#fbbf24" : "#ef4444"}
    />
    <BarUI label="MP" cur={ui.mp} max={ui.maxMp} color="#818cf8" />
    <BarUI label="EXP" cur={ui.exp} max={ui.expToNext} color="#f97316" />
  </>
) : (
  "loading..."
)}</div>
      </div>

      {/* skills */}
      {ui && (
        <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: 12, marginBottom: 10 }}>
          <div style={{ fontSize: 11, color: "#64748b", marginBottom: 8 }}>スキル [1][2][3][4]</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
            {ui.skills.map((sk, i) => (
              <button key={i} onClick={() => useSkill(i)} style={btnStyle(sk.color)}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>[{i + 1}] {sk.name}</span>
                  <span style={{ color: "#94a3b8" }}>{sk.mp}MP</span>
                </div>
                <div style={{ fontSize: 10, marginTop: 4, color: sk.cd > 0 ? "#ef4444" : "#4ade80" }}>{sk.cd > 0 ? `CT:${Math.ceil(sk.cd / 60)}s` : "OK"}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* inventory */}
      {ui && (
        <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: 12, marginBottom: 10 }}>
          <div style={{ fontSize: 11, color: "#64748b", marginBottom: 8 }}>インベントリ（クリックで使用）</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {ui.inventory.map((it, i) => (
              <button key={i} onClick={() => useItem(i)} style={{ width: 48, height: 48, borderRadius: 12, border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.06)", cursor: "pointer", position: "relative", fontSize: 20 }}>
                {it.icon}
                <span style={{ position: "absolute", right: 6, bottom: 3, fontSize: 10, color: "#ffd700", fontWeight: 900 }}>x{it.qty}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* shop */}
      {ui && ui.inShop && (
        <div style={{ background: "rgba(255,215,0,0.06)", borderRadius: 12, padding: 12, border: "1px solid rgba(255,215,0,0.2)", marginBottom: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <div style={{ fontSize: 12, color: "#ffd700", fontWeight: 900 }}>🏪 雑貨屋</div>
            <div style={{ fontSize: 10, color: ui.inShop ? "#4ade80" : "#94a3b8" }}>{ui.inShop ? "建物内" : "建物に入ると利用可"}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {ITEM_TYPES.map((it, i) => (
              <button key={i} onClick={() => buyItem(it)} style={{ ...btnStyle("rgba(255,255,255,0.08)", true), display: "flex", alignItems: "center", gap: 8, justifyContent: "space-between" }}>
                <span style={{ fontSize: 18 }}>{it.icon}</span>
                <span style={{ flex: 1, textAlign: "left" }}>{it.name}</span>
                <span style={{ color: "#ffd700", fontWeight: 900 }}>{it.price}G</span>
              </button>
            ))}
          </div>
          <div style={{ marginTop: 8, fontSize: 10, color: "#94a3b8" }}>建物内（床/ドア）に入ると購入できます。</div>
        </div>
      )}

      {/* chat */}
      {ui && (
        <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: 12 }}>
          <div style={{ fontSize: 11, color: "#64748b", marginBottom: 8 }}>💬 チャット</div>
          <div style={{ maxHeight: 140, overflowY: "auto", fontSize: 11, marginBottom: 8 }}>
            {ui.chat.map((c, i) => (
              <div key={i}><span style={{ color: "#818cf8", fontWeight: 900 }}>{c.from}：</span><span style={{ color: "#cbd5e1" }}>{c.text}</span></div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { sendChat(chatInput); setChatInput(""); } }} placeholder="メッセージ..." style={{ flex: 1, padding: "8px 10px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.06)", color: "#fff" }} />
            <button onClick={() => { sendChat(chatInput); setChatInput(""); }} style={btnStyle("#7c3aed")}>送信</button>
          </div>
        </div>
      )}

      <div style={{ marginTop: 10, color: "#64748b", fontSize: 11, lineHeight: 1.6 }}>
        <div>ダンジョン入口（右下）→ 階段⬆で帰還</div>
        <div>次：装備/クエスト/外部効果音（Part4）</div>
      </div>
    </div>
  </div>
);
}

function drawEnhancedTile(ctx, tt, sx, sy, r, c, tick, map) {
  // Grass detail
  if (tt === TILE_TYPES.GRASS) {
    if ((r * 11 + c * 7) % 3 === 0) {
      ctx.fillStyle = "rgba(190,255,190,0.08)";
      ctx.fillRect(sx + 6, sy + 9, 2, 7);
      ctx.fillRect(sx + 10, sy + 7, 2, 9);
      ctx.fillRect(sx + 26, sy + 24, 2, 8);
    }
    if ((r * 17 + c * 13) % 9 === 0) {
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.fillRect(sx + 18, sy + 18, 6, 3);
    }
  }

  // Road detail
  if (tt === TILE_TYPES.ROAD) {
    ctx.fillStyle = "rgba(100,70,30,0.16)";
    if ((r + c) % 2 === 0) ctx.fillRect(sx + 4, sy + 13, 32, 2);
    if ((r * 3 + c) % 4 === 0) {
      ctx.fillRect(sx + 8, sy + 26, 4, 3);
      ctx.fillRect(sx + 26, sy + 8, 3, 3);
    }
  }

  // Town floor / shop floor
  if (tt === TILE_TYPES.TOWN || tt === TILE_TYPES.FLOOR) {
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 20);
    ctx.lineTo(sx + TILE, sy + 20);
    ctx.moveTo(sx + 20, sy);
    ctx.lineTo(sx + 20, sy + TILE);
    ctx.stroke();
  }

  // Shop / building wall
  if (tt === TILE_TYPES.WALL) {
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(sx + 4, sy + 4, TILE - 8, 5);
    ctx.fillStyle = "rgba(0,0,0,0.20)";
    ctx.fillRect(sx + 4, sy + TILE - 8, TILE - 8, 4);
  }

  // Door highlight
  if (tt === TILE_TYPES.DOOR) {
    ctx.fillStyle = "rgba(255,220,120,0.30)";
    ctx.fillRect(sx + 8, sy + 6, TILE - 16, TILE - 12);
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(sx + TILE / 2 + 6, sy + TILE / 2, 3, 3);
  }

  // Water detail
  if (tt === TILE_TYPES.WATER) {
    const w1 = Math.sin(tick * 0.05 + r + c) * 3;
    const w2 = Math.cos(tick * 0.04 + r * 2 + c) * 2;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(sx + 4 + w1, sy + 12, TILE - 10, 2);
    ctx.fillRect(sx + 8 - w2, sy + 29, TILE - 16, 2);
  }

  // Dungeon wall
  if (tt === TILE_TYPES.DUNGEON_WALL) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(sx, sy + TILE - 8, TILE, 8);

    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx + 6, sy + 10);
    ctx.lineTo(sx + 18, sy + 12);
    ctx.moveTo(sx + 22, sy + 25);
    ctx.lineTo(sx + 34, sy + 21);
    ctx.stroke();

    // Edge highlight if next to floor
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    for (const d of dirs) {
      const nr = r + d[1];
      const nc = c + d[0];
      if (nr >= 0 && nc >= 0 && nr < ROWS && nc < COLS && map[nr][nc] === TILE_TYPES.DUNGEON_FLOOR) {
        ctx.strokeStyle = "rgba(148,163,184,0.25)";
        ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
        break;
      }
    }
  }

  // Dungeon floor
  if (tt === TILE_TYPES.DUNGEON_FLOOR) {
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 20);
    ctx.lineTo(sx + TILE, sy + 20);
    ctx.moveTo(sx + 20, sy);
    ctx.lineTo(sx + 20, sy + TILE);
    ctx.stroke();

    if ((r * 19 + c * 5) % 6 === 0) {
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(sx + 10, sy + 12, 5, 3);
    }
  }

  // Dungeon entrance: glowing portal marker
  if (tt === TILE_TYPES.DUNGEON_ENTRANCE) {
    const pulse = 0.5 + 0.5 * Math.sin(tick * 0.08);
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.beginPath();
    ctx.arc(sx + TILE / 2, sy + TILE / 2, TILE / 2 - 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(167,139,250," + (0.45 + pulse * 0.35) + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx + TILE / 2, sy + TILE / 2, 12 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.90)";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("DGN", sx + TILE / 2, sy + TILE / 2 - 4);
    ctx.fillText("v", sx + TILE / 2, sy + TILE / 2 + 9);
  }
}

function drawMonsterSprite(ctx, m, x, y, sz, tick) {
  const bob = Math.sin(tick * 0.08 + m.id) * 2;
  const cx = x;
  const cy = y - sz * 0.08 + bob;
  const fam = m.family || "slime";

  ctx.save();

  if (fam === "slime") {
    ctx.fillStyle = m.hurt > 0 ? "#ffffff" : m.color;
    ctx.beginPath();
    ctx.ellipse(cx, cy + sz * 0.08, sz * 0.38, sz * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.arc(cx - sz * 0.12, cy - sz * 0.05, sz * 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(cx - sz * 0.12, cy + sz * 0.04, sz * 0.035, 0, Math.PI * 2);
    ctx.arc(cx + sz * 0.12, cy + sz * 0.04, sz * 0.035, 0, Math.PI * 2);
    ctx.fill();
  } else if (fam === "goblin") {
    ctx.fillStyle = m.hurt > 0 ? "#ffffff" : m.color;

    // ears
    ctx.beginPath();
    ctx.moveTo(cx - sz * 0.34, cy - sz * 0.05);
    ctx.lineTo(cx - sz * 0.55, cy - sz * 0.20);
    ctx.lineTo(cx - sz * 0.33, cy + sz * 0.10);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + sz * 0.34, cy - sz * 0.05);
    ctx.lineTo(cx + sz * 0.55, cy - sz * 0.20);
    ctx.lineTo(cx + sz * 0.33, cy + sz * 0.10);
    ctx.fill();

    // head
    ctx.beginPath();
    ctx.arc(cx, cy, sz * 0.32, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#111827";
    ctx.fillRect(cx - sz * 0.14, cy - sz * 0.04, sz * 0.07, sz * 0.07);
    ctx.fillRect(cx + sz * 0.08, cy - sz * 0.04, sz * 0.07, sz * 0.07);

    ctx.fillStyle = "#7f1d1d";
    ctx.fillRect(cx - sz * 0.12, cy + sz * 0.13, sz * 0.24, sz * 0.04);
  } else if (fam === "skeleton") {
    ctx.fillStyle = m.hurt > 0 ? "#ffffff" : "#e5e7eb";
    ctx.beginPath();
    ctx.arc(cx, cy - sz * 0.10, sz * 0.26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(cx - sz * 0.09, cy - sz * 0.12, sz * 0.05, 0, Math.PI * 2);
    ctx.arc(cx + sz * 0.09, cy - sz * 0.12, sz * 0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e5e7eb";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy + sz * 0.10);
    ctx.lineTo(cx, cy + sz * 0.42);
    ctx.moveTo(cx - sz * 0.18, cy + sz * 0.20);
    ctx.lineTo(cx + sz * 0.18, cy + sz * 0.20);
    ctx.moveTo(cx - sz * 0.15, cy + sz * 0.32);
    ctx.lineTo(cx + sz * 0.15, cy + sz * 0.32);
    ctx.stroke();
  } else if (fam === "ogre") {
    ctx.fillStyle = m.hurt > 0 ? "#ffffff" : m.color;

    // body
    ctx.beginPath();
    ctx.roundRect(cx - sz * 0.28, cy - sz * 0.15, sz * 0.56, sz * 0.62, 8);
    ctx.fill();

    // horns
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.moveTo(cx - sz * 0.20, cy - sz * 0.18);
    ctx.lineTo(cx - sz * 0.32, cy - sz * 0.42);
    ctx.lineTo(cx - sz * 0.08, cy - sz * 0.22);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + sz * 0.20, cy - sz * 0.18);
    ctx.lineTo(cx + sz * 0.32, cy - sz * 0.42);
    ctx.lineTo(cx + sz * 0.08, cy - sz * 0.22);
    ctx.fill();

    ctx.fillStyle = "#111827";
    ctx.fillRect(cx - sz * 0.11, cy + sz * 0.02, sz * 0.07, sz * 0.06);
    ctx.fillRect(cx + sz * 0.04, cy + sz * 0.02, sz * 0.07, sz * 0.06);
  } else {
    // dragon / fallback
    ctx.fillStyle = m.hurt > 0 ? "#ffffff" : m.color;

    // wings
    ctx.fillStyle = "rgba(239,68,68,0.55)";
    ctx.beginPath();
    ctx.moveTo(cx - sz * 0.10, cy);
    ctx.lineTo(cx - sz * 0.55, cy - sz * 0.28);
    ctx.lineTo(cx - sz * 0.34, cy + sz * 0.18);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + sz * 0.10, cy);
    ctx.lineTo(cx + sz * 0.55, cy - sz * 0.28);
    ctx.lineTo(cx + sz * 0.34, cy + sz * 0.18);
    ctx.fill();

    ctx.fillStyle = m.hurt > 0 ? "#ffffff" : m.color;
    ctx.beginPath();
    ctx.ellipse(cx, cy, sz * 0.32, sz * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(cx - sz * 0.10, cy - sz * 0.10, sz * 0.04, 0, Math.PI * 2);
    ctx.arc(cx + sz * 0.10, cy - sz * 0.10, sz * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}


function drawMonsterSpriteV2(ctx, m, x, y, sz, tick) { const fam=m.family||"slime", body=m.hurt>0?"#ffffff":(m.color||"#4ade80"); ctx.save(); ctx.fillStyle=body; if(fam==="slime"){ctx.beginPath();ctx.ellipse(x,y,sz*.38,sz*.28,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#111827";ctx.fillRect(x-sz*.14,y-sz*.03,4,4);ctx.fillRect(x+sz*.1,y-sz*.03,4,4);} else if(fam==="goblin"){ctx.beginPath();ctx.arc(x,y,sz*.3,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.moveTo(x-sz*.28,y);ctx.lineTo(x-sz*.48,y-sz*.18);ctx.lineTo(x-sz*.3,y+sz*.12);ctx.fill();ctx.beginPath();ctx.moveTo(x+sz*.28,y);ctx.lineTo(x+sz*.48,y-sz*.18);ctx.lineTo(x+sz*.3,y+sz*.12);ctx.fill();ctx.fillStyle="#111827";ctx.fillRect(x-sz*.12,y-sz*.04,4,4);ctx.fillRect(x+sz*.08,y-sz*.04,4,4);} else if(fam==="skeleton"){ctx.fillStyle="#e5e7eb";ctx.beginPath();ctx.arc(x,y-sz*.12,sz*.25,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#e5e7eb";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y+sz*.08);ctx.lineTo(x,y+sz*.42);ctx.moveTo(x-sz*.18,y+sz*.2);ctx.lineTo(x+sz*.18,y+sz*.2);ctx.stroke();ctx.fillStyle="#111827";ctx.fillRect(x-sz*.1,y-sz*.16,5,5);ctx.fillRect(x+sz*.06,y-sz*.16,5,5);} else if(fam==="ogre"){ctx.fillRect(x-sz*.28,y-sz*.2,sz*.56,sz*.65);ctx.fillStyle="#fde68a";ctx.beginPath();ctx.moveTo(x-sz*.18,y-sz*.2);ctx.lineTo(x-sz*.32,y-sz*.45);ctx.lineTo(x-sz*.05,y-sz*.22);ctx.fill();ctx.beginPath();ctx.moveTo(x+sz*.18,y-sz*.2);ctx.lineTo(x+sz*.32,y-sz*.45);ctx.lineTo(x+sz*.05,y-sz*.22);ctx.fill();} else {ctx.beginPath();ctx.ellipse(x,y,sz*.34,sz*.42,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="rgba(239,68,68,.55)";ctx.beginPath();ctx.moveTo(x-sz*.1,y);ctx.lineTo(x-sz*.55,y-sz*.25);ctx.lineTo(x-sz*.35,y+sz*.18);ctx.fill();ctx.beginPath();ctx.moveTo(x+sz*.1,y);ctx.lineTo(x+sz*.55,y-sz*.25);ctx.lineTo(x+sz*.35,y+sz*.18);ctx.fill();} ctx.restore(); }
drawMonsterSprite = function(ctx, m, x, y, sz, tick) { drawMonsterSpriteV2(ctx, m, x, y, sz, tick); };


function drawMonsterSpriteV3(ctx, m, x, y, sz, tick) { const fam=m.family||"slime",body=m.hurt>0?"#ffffff":(m.color||"#4ade80"); ctx.save(); ctx.fillStyle=body; if(fam==="slime"){ctx.beginPath();ctx.ellipse(x,y,sz*.38,sz*.28,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#111827";ctx.fillRect(x-sz*.14,y-sz*.03,4,4);ctx.fillRect(x+sz*.1,y-sz*.03,4,4);} else {ctx.beginPath();ctx.arc(x,y,sz*.32,0,Math.PI*2);ctx.fill();ctx.fillStyle="#111827";ctx.fillRect(x-sz*.11,y-sz*.06,5,5);ctx.fillRect(x+sz*.06,y-sz*.06,5,5);} ctx.restore(); }


function drawVisibleMonsterBody(ctx, m, x, y, sz, tick) {
  const fam = m.family || "slime";
  const body = m.hurt > 0 ? "#ffffff" : (m.color || "#4ade80");
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.fillStyle = body;
  if (fam === "slime") {
    ctx.beginPath(); ctx.ellipse(x, y, sz*.42, sz*.30, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#0f172a"; ctx.fillRect(x-sz*.14, y-sz*.04, 5, 5); ctx.fillRect(x+sz*.09, y-sz*.04, 5, 5);
  } else if (fam === "skeleton") {
    ctx.fillStyle = "#e5e7eb"; ctx.beginPath(); ctx.arc(x, y-sz*.12, sz*.26, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x,y+sz*.08); ctx.lineTo(x,y+sz*.42); ctx.moveTo(x-sz*.18,y+sz*.20); ctx.lineTo(x+sz*.18,y+sz*.20); ctx.stroke();
    ctx.fillStyle = "#111827"; ctx.fillRect(x-sz*.10,y-sz*.16,5,5); ctx.fillRect(x+sz*.06,y-sz*.16,5,5);
  } else if (fam === "ogre") {
    ctx.fillRect(x-sz*.30, y-sz*.22, sz*.60, sz*.66); ctx.strokeRect(x-sz*.30, y-sz*.22, sz*.60, sz*.66);
    ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.moveTo(x-sz*.18,y-sz*.22); ctx.lineTo(x-sz*.34,y-sz*.46); ctx.lineTo(x-sz*.04,y-sz*.24); ctx.fill(); ctx.beginPath(); ctx.moveTo(x+sz*.18,y-sz*.22); ctx.lineTo(x+sz*.34,y-sz*.46); ctx.lineTo(x+sz*.04,y-sz*.24); ctx.fill();
  } else if (fam === "dragon") {
    ctx.beginPath(); ctx.ellipse(x, y, sz*.35, sz*.43, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(239,68,68,.55)"; ctx.beginPath(); ctx.moveTo(x-sz*.08,y); ctx.lineTo(x-sz*.58,y-sz*.26); ctx.lineTo(x-sz*.35,y+sz*.20); ctx.fill(); ctx.beginPath(); ctx.moveTo(x+sz*.08,y); ctx.lineTo(x+sz*.58,y-sz*.26); ctx.lineTo(x+sz*.35,y+sz*.20); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(x, y, sz*.32, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#111827"; ctx.fillRect(x-sz*.11,y-sz*.06,5,5); ctx.fillRect(x+sz*.06,y-sz*.06,5,5);
  }
  ctx.restore();
}


function drawEnemyBodyAndHpFix15(ctx, m, x, y, sz, tick) {
  if (!m || !m.alive) return;
  const fam = m.family || "slime";
  const phase = typeof m.id === "number" ? m.id : String(m.id || "").split("").reduce((a,ch)=>a+ch.charCodeAt(0),0);
  const yy = y + Math.sin(tick * 0.08 + phase) * 1.5;
  const body = m.hurt > 0 ? "#ffffff" : (m.color || "#4ade80");
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.fillStyle = body;
  if (fam === "slime") {
    ctx.beginPath(); ctx.ellipse(x, yy, sz*.42, sz*.30, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.38)"; ctx.beginPath(); ctx.arc(x-sz*.12, yy-sz*.09, sz*.08, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#0f172a"; ctx.fillRect(x-sz*.14, yy-sz*.01, 5, 5); ctx.fillRect(x+sz*.10, yy-sz*.01, 5, 5);
  } else if (fam === "goblin") {
    ctx.beginPath(); ctx.arc(x, yy, sz*.31, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x-sz*.28,yy); ctx.lineTo(x-sz*.52,yy-sz*.20); ctx.lineTo(x-sz*.30,yy+sz*.14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+sz*.28,yy); ctx.lineTo(x+sz*.52,yy-sz*.20); ctx.lineTo(x+sz*.30,yy+sz*.14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#111827"; ctx.fillRect(x-sz*.12,yy-sz*.05,5,5); ctx.fillRect(x+sz*.06,yy-sz*.05,5,5);
    ctx.fillStyle = "#7f1d1d"; ctx.fillRect(x-sz*.11,yy+sz*.13,sz*.22,3);
  } else if (fam === "skeleton") {
    ctx.fillStyle = "#e5e7eb"; ctx.beginPath(); ctx.arc(x, yy-sz*.12, sz*.26, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x,yy+sz*.08); ctx.lineTo(x,yy+sz*.42); ctx.moveTo(x-sz*.18,yy+sz*.20); ctx.lineTo(x+sz*.18,yy+sz*.20); ctx.moveTo(x-sz*.14,yy+sz*.32); ctx.lineTo(x+sz*.14,yy+sz*.32); ctx.stroke();
    ctx.fillStyle = "#111827"; ctx.fillRect(x-sz*.10,yy-sz*.16,5,5); ctx.fillRect(x+sz*.06,yy-sz*.16,5,5);
  } else if (fam === "ogre") {
    ctx.fillRect(x-sz*.30, yy-sz*.22, sz*.60, sz*.66); ctx.strokeRect(x-sz*.30, yy-sz*.22, sz*.60, sz*.66);
    ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.moveTo(x-sz*.18,yy-sz*.22); ctx.lineTo(x-sz*.34,yy-sz*.48); ctx.lineTo(x-sz*.04,yy-sz*.24); ctx.fill(); ctx.beginPath(); ctx.moveTo(x+sz*.18,yy-sz*.22); ctx.lineTo(x+sz*.34,yy-sz*.48); ctx.lineTo(x+sz*.04,yy-sz*.24); ctx.fill();
    ctx.fillStyle = "#111827"; ctx.fillRect(x-sz*.10,yy+sz*.02,5,5); ctx.fillRect(x+sz*.06,yy+sz*.02,5,5);
  } else {
    ctx.beginPath(); ctx.ellipse(x, yy, sz*.36, sz*.44, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(239,68,68,.58)"; ctx.beginPath(); ctx.moveTo(x-sz*.08,yy); ctx.lineTo(x-sz*.60,yy-sz*.28); ctx.lineTo(x-sz*.36,yy+sz*.20); ctx.fill(); ctx.beginPath(); ctx.moveTo(x+sz*.08,yy); ctx.lineTo(x+sz*.60,yy-sz*.28); ctx.lineTo(x+sz*.36,yy+sz*.20); ctx.fill();
  }
  const bw=Math.max(18,sz*.9), bh=5, pct=Math.max(0,Math.min(1,(m.hp||0)/(m.maxHp||1)));
  ctx.fillStyle="rgba(0,0,0,.65)"; ctx.fillRect(x-bw/2,y-sz*.70,bw,bh);
  ctx.fillStyle=pct>.5?"#4ade80":pct>.25?"#fbbf24":"#ef4444"; ctx.fillRect(x-bw/2,y-sz*.70,bw*pct,bh);
  ctx.restore();
}


function drawFacingArrowFix20(ctx, x, y, dir, color = "#60a5fa") {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = "rgba(0,0,0,0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (dir === DIR.UP) { ctx.moveTo(x, y - 8); ctx.lineTo(x - 6, y + 5); ctx.lineTo(x + 6, y + 5); }
  else if (dir === DIR.DOWN) { ctx.moveTo(x, y + 8); ctx.lineTo(x - 6, y - 5); ctx.lineTo(x + 6, y - 5); }
  else if (dir === DIR.LEFT) { ctx.moveTo(x - 8, y); ctx.lineTo(x + 5, y - 6); ctx.lineTo(x + 5, y + 6); }
  else { ctx.moveTo(x + 8, y); ctx.lineTo(x - 5, y - 6); ctx.lineTo(x - 5, y + 6); }
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

function drawDragonFaceFix20(ctx, x, y, sz) {
  ctx.save();
  // horns
  ctx.fillStyle = "#fde68a";
  ctx.beginPath(); ctx.moveTo(x - sz*.16, y - sz*.22); ctx.lineTo(x - sz*.30, y - sz*.48); ctx.lineTo(x - sz*.03, y - sz*.27); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + sz*.16, y - sz*.22); ctx.lineTo(x + sz*.30, y - sz*.48); ctx.lineTo(x + sz*.03, y - sz*.27); ctx.fill();
  // eyes
  ctx.fillStyle = "#111827";
  ctx.fillRect(x - sz*.13, y - sz*.09, Math.max(4, sz*.08), Math.max(4, sz*.08));
  ctx.fillRect(x + sz*.05, y - sz*.09, Math.max(4, sz*.08), Math.max(4, sz*.08));
  // mouth
  ctx.fillStyle = "#7f1d1d";
  ctx.fillRect(x - sz*.12, y + sz*.12, sz*.24, Math.max(3, sz*.05));
  // small teeth
  ctx.fillStyle = "#fff7ed";
  ctx.fillRect(x - sz*.08, y + sz*.12, 3, 4);
  ctx.fillRect(x + sz*.05, y + sz*.12, 3, 4);
  ctx.restore();
}

function BarUI({ label, cur, max, color }) {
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
function mobileBtnStyle() {
  return { width: 52, height: 52, borderRadius: 14, border: "1px solid rgba(255,255,255,0.22)", background: "rgba(255,255,255,0.14)", color: "#fff", fontWeight: 900, fontSize: 16, touchAction: "none" };
}
function mobileActionBtnStyle() {
  return { height: 50, borderRadius: 14, border: "1px solid rgba(255,255,255,0.22)", background: "rgba(124,58,237,0.76)", color: "#fff", fontWeight: 900, fontSize: 13, touchAction: "none" };
}

function btnStyle(color, outline = false) {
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






