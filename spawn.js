// ============================================================
// utils/spawn.js — モンスター・宝箱・NPCのスポーン
// ============================================================

import { TILE, COLS, ROWS, TILE_TYPES } from "./constants.js";
import { MONSTER_TYPES } from "./monsters.js";
import { ITEM_TYPES } from "./items.js";
import { CLASSES } from "./classes.js";
import { uid, randInt, isPassableTile } from "./helpers.js";

export function spawnMonsters(map, mode = "field") {
  const monsters = [];
  const count = mode === "dungeon" ? 18 : 22;
  const pool  = mode === "dungeon" ? MONSTER_TYPES.slice(0, 4) : MONSTER_TYPES;

  for (let i = 0; i < count; i++) {
    const t = pool[randInt(0, pool.length - 1)];

    // 通行可能なタイルをランダムに探す
    let rx = 0, ry = 0;
    for (let k = 0; k < 240; k++) {
      rx = randInt(0, COLS - 1);
      ry = randInt(0, ROWS - 1);
      const tile = map[ry][rx];
      const ok = mode === "dungeon"
        ? tile === TILE_TYPES.DUNGEON_FLOOR
        : isPassableTile(tile) && tile !== TILE_TYPES.TOWN;
      if (ok) break;
    }

    const lv = mode === "dungeon" ? randInt(3, 9) : randInt(1, 6);
    const hpScale = 1 + lv * 0.12;

    monsters.push({
      id: uid(),
      ...t,
      level:  lv,
      maxHp:  Math.round(t.hp * hpScale),
      hp:     Math.round(t.hp * hpScale),
      atk:    Math.round(t.atk * (1 + lv * 0.08)),
      def:    Math.round(t.def * (1 + lv * 0.06)),
      x:      rx * TILE + TILE / 2,
      y:      ry * TILE + TILE / 2,
      tx:     rx * TILE + TILE / 2,
      ty:     ry * TILE + TILE / 2,
      moveTimer: randInt(40, 140),
      alive:  true,
      hurt:   0,
      slow:   0,
      dot:    0,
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
  const validTiles = new Set([
    TILE_TYPES.GRASS,
    TILE_TYPES.SAND,
    TILE_TYPES.FOREST,
    TILE_TYPES.DUNGEON_FLOOR,
  ]);

  for (let i = 0; i < count; i++) {
    let rx = 1, ry = 1;
    for (let k = 0; k < 300; k++) {
      rx = randInt(1, COLS - 2);
      ry = randInt(1, ROWS - 2);
      if (validTiles.has(map[ry][rx])) break;
    }
    chests.push({
      id:     uid(),
      x:      rx * TILE + TILE / 2,
      y:      ry * TILE + TILE / 2,
      opened: false,
      reward: randomChestReward(),
    });
  }
  return chests;
}

export function spawnNPCPlayers() {
  const names = ["勇者アキラ", "魔法少女ミサキ", "鋼の剣士リュウ", "聖騎士ユイ", "暗黒騎士ケン"];
  const keys  = Object.keys(CLASSES);
  return names.map((name, i) => {
    const cls = keys[i % keys.length];
    return {
      id:         uid(),
      name,
      class:      cls,
      x:          randInt(10, 20) * TILE + TILE / 2,
      y:          randInt(5, 15)  * TILE + TILE / 2,
      level:      randInt(3, 15),
      moveTimer:  randInt(30, 120),
      dir:        randInt(0, 3),
      animFrame:  0,
      animTimer:  0,
    };
  });
}
