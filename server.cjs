// ============================================================
// server.cjs — Eternal Quest サーバー
// WebSocketでプレイヤー・モンスター・宝箱の状態を同期する
// ============================================================

const WebSocket = require("ws");

const PORT = process.env.PORT || 3001;
const wss  = new WebSocket.Server({ port: PORT, path: "/ws" });

// ─── 定数 ────────────────────────────────────────────────────
const TILE = 40, COLS = 30, ROWS = 22;

const TT = {
  GRASS: 0, WATER: 1, MOUNTAIN: 2, FOREST: 3, ROAD: 4,
  TOWN: 5, DUNGEON_ENTRANCE: 6, SAND: 7, WALL: 8, FLOOR: 9,
  DOOR: 10, DUNGEON_WALL: 11, DUNGEON_FLOOR: 12, STAIRS_UP: 13, STAIRS_DOWN: 14,
};
const BLOCK = new Set([TT.WATER, TT.MOUNTAIN, TT.WALL, TT.DUNGEON_WALL]);

const MONSTER_BASE = [
  { hp:  30, atk:  6, exp:  15, gold:   8 },
  { hp:  50, atk: 12, exp:  30, gold:  15 },
  { hp:  70, atk: 18, exp:  55, gold:  25 },
  { hp: 120, atk: 28, exp: 110, gold:  50 },
  { hp: 300, atk: 55, exp: 500, gold: 200 },
  { hp:  12, atk:  8, exp: 900, gold:  80 },
];

// ─── 乱数 (シード固定) ────────────────────────────────────────
let seed = 975318642;
function rnd()     { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function ri(a, b)  { return Math.floor(rnd() * (b - a + 1)) + a; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function nnum(v, def = 0) { const n = Number(v); return Number.isFinite(n) ? n : def; }

// ─── マップ生成（クライアントと同じ構造） ────────────────────
function buildFieldMap() {
  const map = Array.from({ length: ROWS }, () => Array(COLS).fill(TT.GRASS));

  // river
  for (let r = 0; r < ROWS; r++) { map[r][8] = TT.WATER; map[r][9] = TT.WATER; }
  // mountains
  for (let c = 20; c < 26; c++) for (let r = 2; r < 10; r++) map[r][c] = TT.MOUNTAIN;
  // forest
  for (let c = 2; c < 7; c++) for (let r = 12; r < 18; r++) map[r][c] = TT.FOREST;
  // sand
  for (let c = 12; c < 18; c++) for (let r = 16; r < 22; r++) map[r][c] = TT.SAND;

  // roads
  for (let c = 0; c < COLS; c++) map[10][c] = TT.ROAD;
  for (let r = 0; r < ROWS; r++) map[r][14] = TT.ROAD;

  // town expanded
  for (let c = 10; c <= 17; c++) for (let r = 6; r <= 13; r++) map[r][c] = TT.TOWN;
  // plaza
  for (let c = 12; c <= 15; c++) for (let r = 9; r <= 11; r++) map[r][c] = TT.ROAD;

  // shop building (door on south)
  const sx0 = 12, sx1 = 15, sy0 = 7, sy1 = 10;
  for (let r = sy0; r <= sy1; r++) for (let c = sx0; c <= sx1; c++) {
    const border = r === sy0 || r === sy1 || c === sx0 || c === sx1;
    map[r][c] = border ? TT.WALL : TT.FLOOR;
  }
  const doorC = Math.floor((sx0 + sx1) / 2);
  map[sy1][doorC] = TT.DOOR;
  map[sy1 + 1][doorC] = TT.ROAD;

  // dungeon entrance
  map[18][24] = TT.DUNGEON_ENTRANCE;
  map[19][24] = TT.DUNGEON_ENTRANCE;
  return map;
}

function buildDungeonMap() {
  const m = Array.from({ length: ROWS }, () => Array(COLS).fill(TT.DUNGEON_WALL));
  const rooms = [];
  for (let i = 0; i < 7; i++) {
    const w = ri(4, 9), h = ri(4, 8);
    const x = ri(1, COLS - w - 2), y = ri(1, ROWS - h - 2);
    rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
    for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++) m[r][c] = TT.DUNGEON_FLOOR;
  }
  rooms.sort((a, b) => a.cx - b.cx);
  for (let i = 0; i < rooms.length - 1; i++) {
    const a = rooms[i], b = rooms[i + 1];
    for (let c = Math.min(a.cx, b.cx); c <= Math.max(a.cx, b.cx); c++) m[a.cy][c] = TT.DUNGEON_FLOOR;
    for (let r = Math.min(a.cy, b.cy); r <= Math.max(a.cy, b.cy); r++) m[r][b.cx] = TT.DUNGEON_FLOOR;
  }
  const entry = rooms[0]                || { cx: 2,       cy: 2       };
  const exit  = rooms[rooms.length - 1] || { cx: COLS - 3, cy: ROWS - 3 };
  m[entry.cy][entry.cx] = TT.STAIRS_UP;
  m[exit.cy][exit.cx]   = TT.STAIRS_DOWN;
  return { map: m, entry, exit };
}

// ─── ワールドデータ ────────────────────────────────────────────
const FIELD   = buildFieldMap();
const DUNGEON = buildDungeonMap();
const DUNGEON_FLOORS = Array.from({ length: 5 }, (_, i) => ({ floor: i + 1, ...buildDungeonMap() }));

function isPassable(map, x, y) {
  const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
  return !BLOCK.has(map[r][c]);
}

function randomPassable(map, mode) {
  for (let i = 0; i < 800; i++) {
    const c = ri(1, COLS - 2), r = ri(1, ROWS - 2), t = map[r][c];
    if (mode === "dungeon") { if (t === TT.DUNGEON_FLOOR) return { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 }; }
    else if (!BLOCK.has(t) && t !== TT.TOWN && t !== TT.FLOOR && t !== TT.DOOR) return { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 };
  }
  return { x: 14 * TILE + TILE / 2, y: 10 * TILE + TILE / 2 };
}

function randomReward() {
  const r = rnd();
  if (r < 0.38) return { kind: "item",   itemIndex: 0,        qty: 1 };
  if (r < 0.62) return { kind: "item",   itemIndex: 1,        qty: 1 };
  if (r < 0.76) return { kind: "item",   itemIndex: 2,        qty: 1 };
  if (r < 0.94) return { kind: "gold",   gold: ri(25, 140)           };
  return             { kind: "weapon", weaponIndex: ri(0, 5), qty: 1 };
}

function spawnMonsters(prefix, count, map, mode, floor = 1) {
  return Array.from({ length: count }, (_, i) => {
    const metalChance = mode === "dungeon" ? 0.05 + floor * 0.015 : 0.035;
    const typeIndex = rnd() < metalChance ? 5 : (i === count - 1 ? 4 : ri(0, 3));
    const b         = MONSTER_BASE[typeIndex];
    const level     = mode === "dungeon" ? ri(2 + floor * 2, 6 + floor * 3) : ri(1, 8);
    const maxHp     = typeIndex === 5 ? b.hp : Math.round(b.hp * (1 + level * 0.12));
    const pos       = randomPassable(map, mode);
    return {
      id:          prefix + i,
      mode,
      typeIndex,
      level,
      maxHp,
      hp:          maxHp,
      atk:         Math.round(b.atk * (1 + level * 0.08)),
      alive:       true,
      x:           pos.x, y:   pos.y,
      tx:          pos.x, ty:  pos.y,
      exp:         Math.round((b.exp + level * 4) * (typeIndex === 5 ? 1 + floor * 0.35 : 1 + (mode === "dungeon" ? floor * 0.12 : 0))),
      gold:        Math.round((b.gold + level * 2) * (1 + (mode === "dungeon" ? floor * 0.10 : 0))),
      dungeonLevel: mode === "dungeon" ? floor : 0,
      nextWander:  Date.now() + ri(1200, 3200),
      lastHit:     0,
    };
  });
}

function spawnChests(prefix, count, map, mode) {
  return Array.from({ length: count }, (_, i) => {
    const pos = randomPassable(map, mode);
    return { id: prefix + i, mode, x: pos.x, y: pos.y, opened: false, reward: randomReward() };
  });
}

// モンスター・宝箱の初期状態
const fieldMonsters   = spawnMonsters("fm_", 22, FIELD, "field");
const dungeonMonstersByFloor = DUNGEON_FLOORS.map((floor) => spawnMonsters(`dm${floor.floor}_`, 14 + floor.floor * 3, floor.map, "dungeon", floor.floor));
const dungeonMonsters = dungeonMonstersByFloor[0];
const fieldChests     = spawnChests("fc_", 8, FIELD, "field");
const dungeonChestsByFloor = DUNGEON_FLOORS.map((floor) => spawnChests(`dc${floor.floor}_`, 5 + floor.floor, floor.map, "dungeon"));
const dungeonChests   = dungeonChestsByFloor[0];

function dungeonIndexFromId(id, prefix) {
  const m = String(id || "").match(new RegExp("^" + prefix + "(\\d+)_"));
  return m ? clamp(Number(m[1]) - 1, 0, DUNGEON_FLOORS.length - 1) : 0;
}

function monstersForId(id) {
  const sid = String(id || "");
  if (sid.startsWith("dm")) return dungeonMonstersByFloor[dungeonIndexFromId(sid, "dm")] || dungeonMonsters;
  return fieldMonsters;
}

function chestsForId(id) {
  const sid = String(id || "");
  if (sid.startsWith("dc")) return dungeonChestsByFloor[dungeonIndexFromId(sid, "dc")] || dungeonChests;
  return fieldChests;
}

// ワールド状態のスナップショット（全クライアントに配信）
function worldSnapshot() {
  const dungeonFloors = DUNGEON_FLOORS.map((floor, i) => ({
    floor: floor.floor,
    map: floor.map,
    entry: { x: floor.entry.cx, y: floor.entry.cy },
    exit: { x: floor.exit.cx, y: floor.exit.cy },
    monsters: dungeonMonstersByFloor[i],
    chests: dungeonChestsByFloor[i],
  }));
  return {
    fieldMonsters,
    dungeonMap:     DUNGEON.map,
    dungeonEntry:   { x: DUNGEON.entry.cx, y: DUNGEON.entry.cy },
    dungeonExit:    { x: DUNGEON.exit.cx,  y: DUNGEON.exit.cy  },
    dungeonMonsters,
    fieldChests,
    dungeonChests,
    dungeonFloors,
  };
}

// ─── プレイヤー管理 ────────────────────────────────────────────
const players = new Map();

function publicPlayer(p) {
  if (!p) return p;
  const { ws, ...rest } = p;
  return rest;
}

function snapshotPlayers() {
  return Array.from(players.values()).map(publicPlayer);
}

// ─── 送信ヘルパー ─────────────────────────────────────────────
function send(ws, msg) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function broadcast(msg, except = null) {
  const raw = JSON.stringify(msg);
  for (const c of wss.clients) {
    if (c !== except && c.readyState === WebSocket.OPEN) c.send(raw);
  }
}

// ─── モンスターAIティック (100ms) ────────────────────────────
function nearestPlayer(m) {
  let best = null, bestDist = Infinity;
  for (const p of players.values()) {
    if (p.dead) continue;
    if ((p.mode || "field") !== m.mode) continue;
    if (m.mode === "dungeon" && Number(p.dungeonLevel || 1) !== Number(m.dungeonLevel || 1)) continue;
    const d = dist(m.x, m.y, p.x, p.y);
    if (d < bestDist) { bestDist = d; best = p; }
  }
  return { p: best, d: bestDist };
}

function tickMonsters() {
  const now = Date.now();
  const packs = [
    [fieldMonsters,   FIELD,       "field"],
    ...DUNGEON_FLOORS.map((floor, i) => [dungeonMonstersByFloor[i], floor.map, "dungeon"]),
  ];

  for (const [arr, map, mode] of packs) {
    for (const m of arr) {

      // 死亡中の処理
      if (!m.alive) {
        // ダンジョンモンスターは35秒後にリスポーン
        if (m.mode === "dungeon" && m.respawnAt) {
          // リスポーン3秒前に警告を送信
          if (!m.warnedRespawn && now >= m.respawnAt - 3000) {
            m.warnedRespawn = true;
            const pos = randomPassable(map, mode);
            m.respawnX = pos.x; m.respawnY = pos.y;
            broadcast({ type: "spawnWarning", id: m.id, x: m.respawnX, y: m.respawnY, ms: 3000 });
          }
          // リスポーン
          if (now >= m.respawnAt) {
            const pos = (m.respawnX && m.respawnY) ? { x: m.respawnX, y: m.respawnY } : randomPassable(map, mode);
            m.x = m.tx = pos.x; m.y = m.ty = pos.y;
            m.respawnX = 0; m.respawnY = 0;
            m.hp = m.maxHp; m.alive = true; m.respawnAt = 0; m.warnedRespawn = false;
            m.nextWander = now + ri(1000, 3000);
          }
        }
        continue;
      }

      // ターゲット決定
      const { p: target, d: td } = nearestPlayer(m);
      if (target && td < TILE * 4.2) {
        m.tx = target.x; m.ty = target.y;
      } else if (!m.nextWander || now > m.nextWander) {
        const pos = randomPassable(map, mode);
        m.tx = pos.x; m.ty = pos.y;
        m.nextWander = now + ri(1800, 4200);
      }

      // 移動
      const dx = m.tx - m.x, dy = m.ty - m.y, len = Math.hypot(dx, dy);
      if (len > 1) {
        const speed = m.typeIndex === 4 ? 0.8 : 1.1;
        const nx = clamp(m.x + (dx / len) * speed, TILE / 2, COLS * TILE - TILE / 2);
        const ny = clamp(m.y + (dy / len) * speed, TILE / 2, ROWS * TILE - TILE / 2);
        if (isPassable(map, nx, ny)) { m.x = nx; m.y = ny; }
        else { const pos = randomPassable(map, mode); m.tx = pos.x; m.ty = pos.y; }
      }

      // 近接攻撃（1.2秒に1回）
      if (target && td < TILE * 0.85 && now - (m.lastHit || 0) > 1200) {
        m.lastHit = now;
        const dmg = Math.max(1, Math.round(m.atk || 8));
        send(target.ws, { type: "playerDamage", dmg, monsterId: m.id });
        broadcast({ type: "playerHitFx", id: target.id, x: target.x, y: target.y, dmg, mode: target.mode || mode, monsterId: m.id }, target.ws);
      }
    }
  }
}

setInterval(tickMonsters, 100);

// ─── WebSocket接続処理 ────────────────────────────────────────
wss.on("connection", (ws) => {
  let id = null;

  // 接続時にワールド状態を送信
  send(ws, { type: "welcome", players: snapshotPlayers(), ...worldSnapshot(), serverTime: Date.now() });

  ws.on("message", (buf) => {
    let msg;
    try { msg = JSON.parse(buf.toString()); } catch { return; }

    // ─ プレイヤー登録・位置更新 ─
    if (msg.type === "hello" || msg.type === "update") {
      if (!msg.id) return;
      id = String(msg.id);
      const mode = msg.mode === "dungeon" ? "dungeon" : "field";
      const maxHp = Math.max(1, nnum(msg.maxHp, 100));
      players.set(id, {
        id, ws,
        name:       String(msg.name || "Player").slice(0, 16),
        class:      msg.class || "warrior",
        x:          nnum(msg.x),
        y:          nnum(msg.y),
        dir:        nnum(msg.dir, 2),
        level:      nnum(msg.level, 1),
        hp:         clamp(nnum(msg.hp, maxHp), 0, maxHp),
        maxHp,
        dead:       !!msg.dead,
        dungeonLevel: mode === "dungeon" ? clamp(Math.round(nnum(msg.dungeonLevel, 1)), 1, 5) : 0,
        animFrame:  nnum(msg.animFrame, 0),
        mode,
        updatedAt:  Date.now(),
      });
      broadcast({ type: "player", player: publicPlayer(players.get(id)) }, ws);
      return;
    }

    // ─ エフェクト中継 ─
    if (msg.type === "attackFx") {
      broadcast({ type: "attackFx", id, x: nnum(msg.x), y: nnum(msg.y), tx: nnum(msg.tx), ty: nnum(msg.ty), mode: msg.mode || players.get(id)?.mode || "field", color: msg.color || "#e2e8f0", kind: msg.kind || "skill", count: nnum(msg.count, 14) }, ws);
      return;
    }
    if (msg.type === "skillProjectile") {
      broadcast({ type: "skillProjectile", id, projectileId: String(msg.projectileId || "").slice(0, 80), mode: msg.mode || players.get(id)?.mode || "field", x: nnum(msg.x), y: nnum(msg.y), vx: nnum(msg.vx), vy: nnum(msg.vy), color: msg.color || "#fbbf24", life: nnum(msg.life, 60), size: nnum(msg.size, 5), kind: msg.kind || "projectile" }, ws);
      return;
    }
    if (msg.type === "particleFx") {
      broadcast({ type: "particleFx", id, mode: msg.mode || players.get(id)?.mode || "field", x: nnum(msg.x), y: nnum(msg.y), color: msg.color || "#fbbf24", count: nnum(msg.count, 10), kind: msg.kind || "fx" }, ws);
      return;
    }

    // ─ チャット ─
    if (msg.type === "supportSkill") {
      const actor = players.get(id);
      const target = players.get(String(msg.targetId || ""));
      if (!actor || !target) return;
      if ((actor.mode || "field") !== (target.mode || "field")) return;
      if (actor.mode === "dungeon" && Number(actor.dungeonLevel || 1) !== Number(target.dungeonLevel || 1)) return;
      if (dist(actor.x, actor.y, target.x, target.y) > TILE * 5.5) return;

      const kind = msg.kind === "revive" ? "revive" : "heal";
      const amount = Math.max(1, Math.min(999, Math.round(Number(msg.amount) || 1)));
      if (kind === "revive") {
        target.dead = false;
        target.hp = Math.max(1, Math.round((target.maxHp || 100) * 0.45));
      } else {
        if (target.dead) return;
        target.hp = Math.min(target.maxHp || 100, (target.hp || 0) + amount);
      }
      broadcast({
        type: "supportSkill",
        fromId: id,
        from: actor.name,
        targetId: target.id,
        kind,
        amount,
        hp: target.hp,
        maxHp: target.maxHp,
        mode: target.mode || "field",
        dungeonLevel: target.dungeonLevel || 0,
      });
      return;
    }

    if (msg.type === "chat") {
      broadcast({ type: "chat", from: String(msg.from || "Player").slice(0, 16), text: String(msg.text || "").slice(0, 120) }, ws);
      return;
    }

    // ─ モンスターへの攻撃 ─
    if (msg.type === "hitMonster") {
      const arr = monstersForId(msg.id);
      const m   = arr.find((x) => String(x.id) === String(msg.id));
      if (!m || !m.alive) return;

      const dmg = Math.max(1, Math.min(999, Math.round(Number(msg.dmg) || 1)));
      m.hp = Math.max(0, m.hp - dmg);

      if (m.hp <= 0) {
        m.alive = false;
        if (m.mode === "dungeon") m.respawnAt = Date.now() + 35000;

        // 撃破報酬
        send(ws, { type: "reward", exp: m.exp, gold: m.gold });

        // アイテムドロップ（28%の確率）
        if (rnd() < 0.28) {
          send(ws, { type: "itemDrop", itemIndex: ri(0, 2), qty: 1 });
        }

        // 宝箱ドロップ（18%の確率）
        if (rnd() < 0.18) {
          const floorIdx = m.mode === "dungeon" ? clamp(Number(m.dungeonLevel || 1) - 1, 0, DUNGEON_FLOORS.length - 1) : 0;
          const chestArr = m.mode === "dungeon" ? dungeonChestsByFloor[floorIdx] : fieldChests;
          const prefix   = m.mode === "dungeon" ? `dc${floorIdx + 1}_drop_` : "fc_drop_";
          const chest    = { id: prefix + Date.now() + "_" + Math.floor(rnd() * 99999), mode: m.mode || "field", x: m.x, y: m.y, opened: false, reward: randomReward() };
          chestArr.push(chest);
          broadcast({ type: "chestDrop", chest });
        }
      }

      const effectColor = /^#[0-9a-fA-F]{6}$/.test(String(msg.effectColor || "")) ? String(msg.effectColor) : "#e2e8f0";
      const projectileId = String(msg.projectileId || "").slice(0, 80);
      const attackKind = String(msg.attackKind || "attack").slice(0, 24);
      broadcast({ type: "monsterState", monster: m, dmg, attackerId: id, effectColor, projectileId, attackKind });
      return;
    }

    // ─ 宝箱を開ける ─
    if (msg.type === "openChest") {
      const arr = chestsForId(msg.id);
      const ch  = arr.find((x) => String(x.id) === String(msg.id));
      if (!ch || ch.opened) return;
      ch.opened = true;
      send(ws, { type: "chestReward", chestId: ch.id, reward: ch.reward });
      broadcast({ type: "chestOpen", chestId: ch.id });
      return;
    }
  });

  ws.on("close", () => {
    if (id) { players.delete(id); broadcast({ type: "leave", id }); }
  });
});

// ─── 定期ブロードキャスト (250ms) ─────────────────────────────
setInterval(() => {
  const now = Date.now();

  // タイムアウトしたプレイヤーを削除（15秒間更新なし）
  for (const [pid, p] of players.entries()) {
    if (now - p.updatedAt > 15000) {
      players.delete(pid);
      broadcast({ type: "leave", id: pid });
    }
  }

  // 全プレイヤーにワールド状態を配信
  broadcast({ type: "state", players: snapshotPlayers(), ...worldSnapshot(), serverTime: now });
}, 250);

console.log(`Eternal Quest server running → ws://localhost:${PORT}/ws`);
