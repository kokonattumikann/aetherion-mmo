// utils/spawn.js — モンスター・宝箱のスポーン
import { TILE, COLS, ROWS, TILE_TYPES, MONSTER_TYPES, ITEM_TYPES, CLASSES } from "../constants.js";
import { randInt, isPassableTile, uid } from "./helpers.js";
import { generateDungeonMap } from "./maps.js";

export function spawnMonsters(map, mode = "field", floor = 1) {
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


export function randomChestReward() {
  const roll = Math.random();
  if (roll < 0.45) return { kind: "item", item: { ...ITEM_TYPES[0], qty: 1 } };
  if (roll < 0.75) return { kind: "item", item: { ...ITEM_TYPES[1], qty: 1 } };
  if (roll < 0.90) return { kind: "item", item: { ...ITEM_TYPES[2], qty: 1 } };
  return { kind: "gold", gold: randInt(25, 120) };
}

export function spawnChests(map, count = 6) {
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

export function createDungeonFloor(floor = 1) {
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

export function spawnNPCPlayers() {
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

