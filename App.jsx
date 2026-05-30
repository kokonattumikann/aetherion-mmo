import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

// ── 定数・データ ───────────────────────────────────────────────
import {
  BASIC_ATTACK_CD_MS,
  TILE, COLS, ROWS, VIEW_COLS, VIEW_ROWS, BASE_W, BASE_H, PANEL_W,
  DIR, TILE_TYPES,
} from "./constants.js";
import { CLASSES }       from "./classes.js";
import { MONSTER_TYPES } from "./monsters.js";
import { ITEM_TYPES, WEAPON_TYPES } from "./items.js";

// ── ユーティリティ ────────────────────────────────────────────
import { uid, randInt, clamp, dist, safeNum, tileAt, isPassableTile, isProjectilePassable, dirVec, tileColor } from "./helpers.js";
import { generateFieldMap, generateDungeonMap } from "./maps.js";
import { spawnMonsters, spawnChests }           from "./spawn.js";
import { createSfxEngine }                      from "./sfx.js";

// ── 描画 ─────────────────────────────────────────────────────
import { drawSprite12, classPalette }  from "./sprite.js";
import { drawMonster, drawDragonFace } from "./monsters_render.js";
import {
  BarUI, MobileCdBar,
  btnStyle, mobileBtnStyle, mobileActionBtnStyle,
  getAttackCdInfo, getSkillCdInfo,
} from "./ui.js";

// ─────────────────────────────────────────────────────────────
export default function App() { return <MMO />; }
// ─────────────────────────────────────────────────────────────

function MMO() {
  const canvasRef  = useRef(null);
  const miniRef    = useRef(null);
  const panelRef   = useRef(null);
  const animRef    = useRef(null);
  const keysRef    = useRef({});
  const stateRef   = useRef(null);
  const sfxRef     = useRef(null);
  const audioUnlockedRef = useRef(false);
  const footstepRef = useRef({ last: 0 });

  // オンライン同期
  const onlineIdRef      = useRef("p_" + Math.random().toString(36).slice(2));
  const wsRef            = useRef(null);
  const remotePlayersRef = useRef({});
  const [onlineStatus, setOnlineStatus] = useState("offline");

  const [screen, setScreen]         = useState("title");
  const [playerName, setPlayerName] = useState("勇者");
  const [selectedClass, setSelectedClass] = useState(null);
  const [ui, setUi]                 = useState(null);
  const [chatInput, setChatInput]   = useState("");
  const [mute, setMute]             = useState(false);
  const [view, setView]             = useState(() => ({ scale: 1, dpr: Math.min(2, window.devicePixelRatio || 1) }));

  const classKeys = useMemo(() => Object.keys(CLASSES), []);

  // ゲーム画面に入ったときにリサイズを強制発火
  useEffect(() => {
    if (screen !== "game") return;
    const fire = () => window.dispatchEvent(new Event("resize"));
    const t1 = setTimeout(fire, 0);
    const t2 = setTimeout(fire, 120);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [screen]);

  // キャンバスサイズ計算
  useEffect(() => {
    const onResize = () => {
      const panelW = panelRef.current?.getBoundingClientRect().width || PANEL_W;
      const availW = Math.max(320, window.innerWidth - panelW - 24);
      const availH = window.innerHeight;
      const scale  = clamp(Math.min(availW / BASE_W, availH / BASE_H), 0.75, 2.2);
      const dpr    = Math.min(2, window.devicePixelRatio || 1);
      setView({ scale, dpr });
      const cv = canvasRef.current;
      if (cv) {
        cv.width  = Math.floor(BASE_W * dpr);
        cv.height = Math.floor(BASE_H * dpr);
      }
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // ─── ゲーム初期化 ──────────────────────────────────────────
  const initGame = useCallback((cls) => {
    const base     = CLASSES[cls];
    const fieldMap = generateFieldMap();
    const skills   = base.skills.map((sk) => ({ ...sk, cd: 0, maxCd: sk.cd }));

    stateRef.current = {
      mode: "field",
      field:   { map: fieldMap, monsters: spawnMonsters(fieldMap, "field"), chests: spawnChests(fieldMap, 5) },
      dungeon: null,
      map:      fieldMap,
      monsters: [],
      otherPlayers: [],
      projectiles:  [],
      remoteProjectiles: [],
      particles:    [],
      floatingTexts: [],
      spawnWarnings: [],
      chat: [{ from: "システム", text: "ゲームへようこそ！" }],
      camera: { x: 0, y: 0 },
      tick:       0,
      lastPortal: 0,
      player: {
        name:  playerName,
        class: cls,
        color: base.color,
        icon:  base.icon,
        x: 13 * TILE + TILE / 2,
        y: 10 * TILE + TILE / 2,
        hp: base.hp, maxHp: base.hp,
        mp: base.mp, maxMp: base.mp,
        atk: base.atk, def: base.def, spd: base.spd,
        level: 1, exp: 0, expToNext: 100,
        gold: 150,
        buffs: { defUp: 0, critUp: 0, evade: 0 },
        skills,
        dir: DIR.DOWN, animFrame: 0, animTimer: 0,
        invincible: 0, dead: false,
        inTown: false, inShop: false,
        weapon: null,
        basicAttackReadyAt: 0,
      },
      inventory: [{ ...ITEM_TYPES[0], qty: 3 }, { ...ITEM_TYPES[1], qty: 2 }],
    };

    const s = stateRef.current;
    s.monsters = s.field.monsters;
    s.chests   = s.field.chests;

    if (!sfxRef.current) sfxRef.current = createSfxEngine();
    footstepRef.current.last = 0;
    setUi(null);
  }, [playerName]);

  // ─── キーボード入力 ────────────────────────────────────────
  useEffect(() => {
    if (screen !== "game") return;
    const down = async (e) => {
      keysRef.current[e.key] = true;
      if (!mute && sfxRef.current && !audioUnlockedRef.current) {
        audioUnlockedRef.current = true;
        try { await sfxRef.current.ensure(); } catch {}
      }
      if (["1","2","3","4"].includes(e.key)) useSkill(parseInt(e.key, 10) - 1);
      if (e.key === " ") basicAttack();
      if ([" ","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.key)) e.preventDefault();
    };
    const up = (e) => { keysRef.current[e.key] = false; };
    window.addEventListener("keydown", down, { passive: false });
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [screen, mute]);

  // ─── WebSocket 接続 ────────────────────────────────────────
  useEffect(() => {
    if (screen !== "game") return;
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const ws    = new WebSocket(proto + "://" + window.location.host + "/ws");
    wsRef.current = ws;
    setOnlineStatus("connecting");

    ws.onopen = () => {
      setOnlineStatus("online");
      const st = stateRef.current;
      if (!st) return;
      const p = st.player;
      ws.send(JSON.stringify({ type: "hello", id: onlineIdRef.current, name: p.name, class: p.class, x: p.x, y: p.y, dir: p.dir, level: p.level, animFrame: p.animFrame, mode: st.mode }));
    };
    ws.onerror = () => setOnlineStatus("error");
    ws.onclose = () => { if (wsRef.current === ws) wsRef.current = null; setOnlineStatus("offline"); };

    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      const st = stateRef.current;

      // プレイヤー同期
      if ((msg.type === "welcome" || msg.type === "state") && Array.isArray(msg.players)) {
        const next = {};
        msg.players.forEach((pl) => { if (pl.id !== onlineIdRef.current) next[pl.id] = normalizeRemotePlayer(pl); });
        remotePlayersRef.current = next;
      }
      if (msg.type === "player" && msg.player?.id !== onlineIdRef.current) {
        remotePlayersRef.current = { ...remotePlayersRef.current, [msg.player.id]: normalizeRemotePlayer(msg.player) };
      }
      if (msg.type === "leave" && msg.id) {
        const next = { ...remotePlayersRef.current };
        delete next[msg.id];
        remotePlayersRef.current = next;
      }

      if (!st) return;

      // ワールド同期
      if (msg.type === "welcome" || msg.type === "state") applyServerWorld(msg);

      // モンスター同期
      if (msg.type === "monsterState" && msg.monster) {
        const mm = st.monsters?.find((x) => String(x.id) === String(msg.monster.id));
        if (mm) {
          const old = mm.hp;
          mm.hp    = msg.monster.hp;
          mm.alive = msg.monster.alive;
          mm.x = mm.tx = msg.monster.x;
          mm.y = mm.ty = msg.monster.y;
          mm.hurt = 12;
          mm._lastHp = mm.hp;
          const dmg = typeof msg.dmg === "number" ? msg.dmg : Math.max(0, Math.round(old - mm.hp));
          if (dmg > 0) { spawnFloatingText(st, mm.x, mm.y - 24, "-" + dmg, "#e2e8f0"); spawnParticles(st, mm.x, mm.y, "#e2e8f0", 10); }
        }
      }

      // 宝箱同期
      if (msg.type === "chestOpen" && msg.chestId && st.chests) {
        const cc = st.chests.find((x) => String(x.id) === String(msg.chestId));
        if (cc) cc.opened = true;
      }

      // プレイヤー被弾
      if (msg.type === "playerDamage") {
        const p   = st.player;
        const dmg = msg.dmg || 1;
        p.hp = Math.max(0, p.hp - dmg);
        p.invincible = 45;
        spawnFloatingText(st, p.x, p.y - 22, "-" + dmg, "#ef4444");
        spawnParticles(st, p.x, p.y, "#ef4444", 6);
        if (p.hp <= 0 && !p.dead) { p.dead = true; setTimeout(() => setScreen("gameover"), 250); }
      }

      // エフェクト同期
      if (msg.type === "attackFx" && (msg.mode || "field") === (st.mode || "field") && msg.id !== onlineIdRef.current) {
        if (typeof msg.x === "number") spawnParticles(st, msg.x, msg.y, msg.color || "#e2e8f0", Math.floor((msg.count || 12) * 0.6));
        if (typeof msg.tx === "number") spawnParticles(st, msg.tx, msg.ty, msg.color || "#e2e8f0", msg.count || 14);
      }
      if (msg.type === "playerHitFx" && (msg.mode || "field") === (st.mode || "field") && msg.id !== onlineIdRef.current) {
        const op = remotePlayersRef.current?.[msg.id];
        const x  = typeof msg.x === "number" ? msg.x : op?.x;
        const y  = typeof msg.y === "number" ? msg.y : op?.y;
        if (typeof x === "number") { spawnParticles(st, x, y, "#ef4444", 9); if (msg.dmg) spawnFloatingText(st, x, y - 22, "-" + msg.dmg, "#ef4444"); }
      }
      if (msg.type === "skillProjectile" && (msg.mode || "field") === (st.mode || "field") && msg.id !== onlineIdRef.current) {
        st.remoteProjectiles.push({ id: "rp_" + Date.now() + "_" + Math.random(), x: safeNum(msg.x), y: safeNum(msg.y), vx: safeNum(msg.vx), vy: safeNum(msg.vy), color: msg.color || "#fbbf24", life: Math.min(90, safeNum(msg.life, 60)), maxLife: Math.min(90, safeNum(msg.life, 60)), size: clamp(safeNum(msg.size, 5), 3, 10), alpha: 1, kind: msg.kind || "projectile" });
      }
      if (msg.type === "particleFx" && (msg.mode || "field") === (st.mode || "field") && msg.id !== onlineIdRef.current) {
        if (typeof msg.x === "number") spawnParticles(st, msg.x, msg.y, msg.color || "#fbbf24", clamp(safeNum(msg.count, 10), 1, 30));
      }

      // リスポーン予告
      if (msg.type === "spawnWarning") {
        st.spawnWarnings = st.spawnWarnings || [];
        st.spawnWarnings.push({ id: msg.id, x: msg.x, y: msg.y, until: Date.now() + (msg.ms || 3000) });
      }

      // 報酬
      if (msg.type === "reward")     applyReward(st, msg);
      if (msg.type === "chestReward") applyChestReward(st, msg);
      if (msg.type === "itemDrop") {
        const item = ITEM_TYPES[msg.itemIndex || 0] || ITEM_TYPES[0];
        addInventoryItem(st, item, msg.qty || 1);
        spawnFloatingText(st, st.player.x, st.player.y - 70, item.name + " DROP", "#4ade80");
      }
      if (msg.type === "chestDrop" && msg.chest) {
        const arr = String(msg.chest.id).startsWith("dc_") ? (st.dungeon?.chests || []) : (st.field?.chests || []);
        arr.push(msg.chest);
        if (st.chests === arr || (!st.chests && arr.length)) st.chests = arr;
      }
      if (msg.type === "chat") {
        st.chat.push({ from: msg.from || "Player", text: msg.text || "" });
        if (st.chat.length > 30) st.chat.shift();
      }
    };

    return () => { try { ws.close(); } catch {} if (wsRef.current === ws) wsRef.current = null; };
  }, [screen]);

  // ─── メインループ 60fps ────────────────────────────────────
  useEffect(() => {
    if (screen !== "game" || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    const loop = () => {
      if (!stateRef.current) return;
      update();
      render(ctx);
      renderMiniMap();
      animRef.current = requestAnimationFrame(loop);
    };
    animRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animRef.current);
  }, [screen, view, mute]);

  // ─── update ────────────────────────────────────────────────
  function update() {
    const s = stateRef.current;
    const p = s.player;
    if (p.dead) return;
    s.tick++;

    // バフ・スキルCD
    p.skills.forEach((sk) => sk.cd > 0 && sk.cd--);
    if (p.buffs.defUp > 0) p.buffs.defUp--;
    if (p.buffs.critUp > 0) p.buffs.critUp--;
    if (p.buffs.evade > 0) p.buffs.evade--;
    if (p.invincible > 0) p.invincible--;

    // 移動
    const keys = keysRef.current;
    let dx = 0, dy = 0;
    if (keys["ArrowLeft"]  || keys["a"]) { dx = -p.spd; p.dir = DIR.LEFT; }
    if (keys["ArrowRight"] || keys["d"]) { dx =  p.spd; p.dir = DIR.RIGHT; }
    if (keys["ArrowUp"]    || keys["w"]) { dy = -p.spd; p.dir = DIR.UP; }
    if (keys["ArrowDown"]  || keys["s"]) { dy =  p.spd; p.dir = DIR.DOWN; }
    if (dx && dy) { dx *= 0.707; dy *= 0.707; }

    const moving = dx !== 0 || dy !== 0;
    if (moving && isPassableTile(tileAt(s.map, p.x + dx, p.y).t))    p.x = clamp(p.x + dx, TILE / 2, COLS * TILE - TILE / 2);
    if (moving && isPassableTile(tileAt(s.map, p.x, p.y + dy).t))    p.y = clamp(p.y + dy, TILE / 2, ROWS * TILE - TILE / 2);

    if (moving) {
      p.animTimer++;
      if (p.animTimer > 8) { p.animTimer = 0; p.animFrame = (p.animFrame + 1) % 4; }
      if (!mute && s.tick - footstepRef.current.last > 16) {
        footstepRef.current.last = s.tick;
        const here = tileAt(s.map, p.x, p.y).t;
        const key  = s.mode === "dungeon" ? "step_dungeon"
                   : [TILE_TYPES.ROAD, TILE_TYPES.TOWN, TILE_TYPES.FLOOR, TILE_TYPES.DOOR].includes(here) ? "step_road"
                   : "step_grass";
        sfxRef.current?.play(key);
      }
    }

    const here = tileAt(s.map, p.x, p.y);
    p.inTown = [TILE_TYPES.TOWN, TILE_TYPES.FLOOR, TILE_TYPES.DOOR].includes(here.t);
    p.inShop = [TILE_TYPES.FLOOR, TILE_TYPES.DOOR].includes(here.t);

    // ポータル判定
    if (s.tick - s.lastPortal > 40) {
      if (s.mode === "field"   && here.t === TILE_TYPES.DUNGEON_ENTRANCE) { enterDungeon(); s.lastPortal = s.tick; !mute && sfxRef.current?.play("open"); }
      if (s.mode === "dungeon" && here.t === TILE_TYPES.STAIRS_UP)        { exitDungeon();  s.lastPortal = s.tick; !mute && sfxRef.current?.play("open"); }
    }

    s.camera.x = clamp(p.x - BASE_W / 2, 0, COLS * TILE - BASE_W);
    s.camera.y = clamp(p.y - BASE_H / 2, 0, ROWS * TILE - BASE_H);

    // 自然回復
    if (s.tick % 180 === 0 && p.mp < p.maxMp) p.mp = Math.min(p.maxMp, p.mp + 5);
    if (p.inTown && s.tick % 60 === 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 8);

    updateChests();
    updateMonsters();
    updateProjectiles();

    // リモート投射物
    s.remoteProjectiles = s.remoteProjectiles.filter((rp) => rp.life > 0);
    s.remoteProjectiles.forEach((rp) => {
      rp.life--; rp.x += rp.vx; rp.y += rp.vy;
      const t = tileAt(s.map, rp.x, rp.y);
      if (!t.valid || !isProjectilePassable(t.t)) { spawnParticles(s, rp.x, rp.y, rp.color || "#fbbf24", 10); rp.life = 0; }
      rp.alpha = rp.life / (rp.maxLife || 1);
    });

    // パーティクル・フローティングテキスト更新
    s.particles = s.particles.filter((pt) => pt.life > 0);
    s.particles.forEach((pt) => { pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.08; pt.life--; pt.alpha = pt.life / pt.maxLife; });
    s.floatingTexts = s.floatingTexts.filter((ft) => ft.life > 0);
    s.floatingTexts.forEach((ft) => { ft.y -= 0.8; ft.life--; ft.alpha = ft.life / ft.maxLife; });

    // 死亡判定
    if (p.hp <= 0 && !p.dead) { p.dead = true; !mute && sfxRef.current?.play("dead"); setTimeout(() => setScreen("gameover"), 250); }

    // サーバーへ位置送信（6フレームに1回）
    if (s.tick % 6 === 0 && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "update", id: onlineIdRef.current, name: p.name, class: p.class, x: p.x, y: p.y, dir: p.dir, level: p.level, animFrame: p.animFrame, mode: s.mode }));
    }

    // UI更新（3フレームに1回）
    if (s.tick % 3 === 0) {
      setUi({
        mode: s.mode,
        hp: p.hp, maxHp: p.maxHp,
        mp: p.mp, maxMp: p.maxMp,
        level: p.level, exp: p.exp, expToNext: p.expToNext,
        gold: p.gold,
        inTown: p.inTown, inShop: p.inShop,
        skills: p.skills.slice(0, 4).map((x) => ({ ...x })),
        inventory: s.inventory.map((x) => ({ ...x })),
        weapon: p.weapon ? { ...p.weapon } : null,
        basicAttackReadyAt: p.basicAttackReadyAt || 0,
        chat: s.chat.slice(-10),
      });
    }
  }

  // ─── 宝箱チェック ──────────────────────────────────────────
  function updateChests() {
    const s = stateRef.current;
    if (!s?.chests) return;
    const p = s.player;
    s.chests.forEach((ch) => {
      if (!ch || ch.opened) return;
      if (dist(p.x, p.y, ch.x, ch.y) < TILE * 1.15) {
        ch.opened = true;
        const online = wsRef.current?.readyState === WebSocket.OPEN;
        if (online) {
          wsRef.current.send(JSON.stringify({ type: "openChest", id: ch.id }));
          spawnFloatingText(s, ch.x, ch.y - 22, "OPEN", "#ffd700");
          spawnParticles(s, ch.x, ch.y, "#ffd700", 12);
          return;
        }
        const r = ch.reward;
        if (r?.kind === "gold")   { p.gold += r.gold || 0; spawnFloatingText(s, ch.x, ch.y - 24, "+" + (r.gold || 0) + "G", "#ffd700"); }
        else if (r?.kind === "item") { const item = ITEM_TYPES[r.itemIndex || 0] || ITEM_TYPES[0]; addInventoryItem(s, item, r.qty || 1); spawnFloatingText(s, ch.x, ch.y - 24, item.name + " GET", "#4ade80"); }
        else if (r?.kind === "weapon") { const weapon = WEAPON_TYPES[r.weaponIndex || 0] || WEAPON_TYPES[0]; addInventoryItem(s, weapon, 1); spawnFloatingText(s, ch.x, ch.y - 24, weapon.name + " GET", "#fbbf24"); }
        else if (r?.item) { addInventoryItem(s, r.item, r.item.qty || 1); spawnFloatingText(s, ch.x, ch.y - 24, r.item.name + " GET", "#4ade80"); }
        spawnParticles(s, ch.x, ch.y, "#ffd700", 18);
        !mute && sfxRef.current?.play("coin");
      }
    });
  }

  // ─── モンスター更新 ────────────────────────────────────────
  function updateMonsters() {
    const s = stateRef.current;
    const p = s.player;
    s.monsters.forEach((m) => {
      if (!m.alive) return;
      if (m.hurt > 0) m.hurt--;
      if (m.slow > 0) m.slow--;

      m.animTimer = (m.animTimer || 0) + 1;
      if (m.animTimer > 12) { m.animTimer = 0; m.animFrame = ((m.animFrame || 0) + 1) % 4; }

      // サーバー管理モンスター（オフライン時のみ近接ダメージ）
      if (m.serverOwned) {
        const online = wsRef.current?.readyState === WebSocket.OPEN;
        if (!online && dist(p.x, p.y, m.x, m.y) < TILE * 0.9 && p.invincible === 0 && s.tick % 90 === 0) {
          const dmg = Math.max(1, Math.round((m.atk || 8) * 0.65) - (p.def + (p.buffs.defUp > 0 ? 8 : 0)) + randInt(-2, 2));
          p.hp = Math.max(0, p.hp - dmg);
          p.invincible = 60;
          spawnFloatingText(s, p.x, p.y - 20, "-" + dmg, "#ef4444");
          spawnParticles(s, p.x, p.y, "#ef4444", 6);
          !mute && sfxRef.current?.play("hit");
        }
        return;
      }

      // ローカルモンスター AI
      m.moveTimer--;
      if (m.moveTimer <= 0) {
        m.moveTimer = randInt(40, 120);
        const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
        if (d < TILE * 5) {
          const sp = 1.1 + Math.random();
          m.tx = m.x + (dx / (d || 1)) * sp * TILE;
          m.ty = m.y + (dy / (d || 1)) * sp * TILE;
        } else {
          const dirs = [[TILE,0],[-TILE,0],[0,TILE],[0,-TILE]];
          const [ddx, ddy] = dirs[randInt(0, 3)];
          m.tx = m.x + ddx; m.ty = m.y + ddy;
        }
      }

      const mdx = m.tx - m.x, mdy = m.ty - m.y, md = Math.hypot(mdx, mdy);
      if (md > 1) {
        const step = Math.min(md, 2.0 * (m.slow > 0 ? 0.55 : 1));
        const nmx  = m.x + (mdx / md) * step;
        const nmy  = m.y + (mdy / md) * step;
        const t    = tileAt(s.map, nmx, nmy);
        if (t.valid && isPassableTile(t.t)) { m.x = nmx; m.y = nmy; }
      }

      // 近接攻撃
      if (dist(p.x, p.y, m.x, m.y) < TILE * 0.9 && p.invincible === 0 && s.tick % 75 === 0) {
        const dmg = Math.max(1, m.atk - (p.def + (p.buffs.defUp > 0 ? 8 : 0)) + randInt(-3, 3));
        p.hp = Math.max(0, p.hp - dmg);
        p.invincible = 60;
        spawnFloatingText(s, p.x, p.y - 20, `-${dmg}`, "#ef4444");
        spawnParticles(s, p.x, p.y, "#ef4444", 6);
        !mute && sfxRef.current?.play("hit");
      }
    });
  }

  // ─── 投射物更新 ────────────────────────────────────────────
  function updateProjectiles() {
    const s = stateRef.current;
    s.projectiles = s.projectiles.filter((pr) => pr.life > 0);
    s.projectiles.forEach((pr) => {
      pr.life--; pr.x += pr.vx; pr.y += pr.vy; pr.alpha = pr.life / pr.maxLife;
      const t = tileAt(s.map, pr.x, pr.y);
      if (!t.valid || !isProjectilePassable(t.t)) {
        pr.life = 0;
        spawnParticles(s, pr.x, pr.y, pr.color, 10);
        sendParticleFx(pr.x, pr.y, pr.color, 10, "hit");
        return;
      }
      s.monsters.forEach((m) => {
        if (!m.alive || pr.life <= 0) return;
        if (dist(pr.x, pr.y, m.x, m.y) < TILE * 0.45 * m.size) {
          const real = Math.max(1, Math.round(pr.dmg) - m.def);
          m.hp -= real; m.hurt = 10;
          spawnFloatingText(s, m.x, m.y - 24, `-${real}`, pr.color);
          spawnParticles(s, m.x, m.y, pr.color, 8);
          sendAttackFx(m, pr.color, pr.kind || "projectile");
          !mute && sfxRef.current?.play("hit");
          if (pr.kind === "slow") m.slow = 120;
          syncMonsterHit(m);
          if (m.hp <= 0) { if (wsRef.current?.readyState === WebSocket.OPEN) m.hp = 1; else killMonster(m); }
          if (!pr.pierce) pr.life = 0;
        }
      });
    });
  }

  // ─── モンスター撃破 ────────────────────────────────────────
  function killMonster(m) {
    const s = stateRef.current;
    const p = s.player;
    m.alive = false;
    const expGain  = m.exp  + Math.floor(m.level * 4);
    const goldGain = m.gold + Math.floor(m.level * 2);
    p.exp  += expGain;
    p.gold += goldGain;
    spawnFloatingText(s, m.x, m.y - 6,  `+${expGain}EXP`, "#fbbf24");
    spawnFloatingText(s, m.x, m.y + 14, `+${goldGain}G`,  "#ffd700");
    spawnParticles(s, m.x, m.y, m.color, 18);
    !mute && sfxRef.current?.play("coin");

    // レベルアップ
    while (p.exp >= p.expToNext) {
      p.exp -= p.expToNext;
      p.level++;
      p.expToNext = Math.floor(p.expToNext * 1.5);
      p.maxHp += 12; p.hp = p.maxHp;
      p.maxMp += 8;  p.mp = p.maxMp;
      p.atk += 3; p.def += 2;
      spawnFloatingText(s, p.x, p.y - 60, `LEVEL UP! Lv${p.level}`, "#ffd700");
      spawnParticles(s, p.x, p.y, "#ffd700", 30);
      !mute && sfxRef.current?.play("level");
    }

    // フィールドは8秒後リスポーン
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
        m.x = m.tx = rx * TILE + TILE / 2;
        m.y = m.ty = ry * TILE + TILE / 2;
      }, 8000);
    }
  }

  // ─── エフェクト生成 ────────────────────────────────────────
  function spawnParticles(s, x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1 + Math.random() * 3;
      s.particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 2, color, life: 26 + randInt(0, 20), maxLife: 50, alpha: 1, size: 2.5 + Math.random() * 3 });
    }
  }

  function spawnFloatingText(s, x, y, text, color) {
    // "-1"はダメージ表示のみ（他のテキストでは無視）
    if ((String(text) === "-1") && !["#ef4444","#f87171"].includes(color)) return;
    s.floatingTexts.push({ x, y, text, color, life: 60, maxLife: 60, alpha: 1 });
  }

  // ─── 通常攻撃 ──────────────────────────────────────────────
  function basicAttack() {
    const s = stateRef.current;
    const p = s?.player;
    if (!p) return;
    if (p.basicAttackReadyAt && Date.now() < p.basicAttackReadyAt) return;

    p.basicAttackReadyAt = Date.now() + BASIC_ATTACK_CD_MS;
    const { x: vx, y: vy } = dirVec(p.dir);
    const melee = ["warrior","rogue","healer"].includes(p.class);

    if (melee) {
      const cx = p.x + vx * TILE * 0.75;
      const cy = p.y + vy * TILE * 0.75;
      const dmg = p.atk * 0.9 + randInt(-2, 3);
      spawnParticles(s, cx, cy, p.color, 6);
      let hit = false;
      s.monsters.forEach((m) => {
        if (!m.alive) return;
        if (dist(cx, cy, m.x, m.y) < TILE * 0.9) {
          hit = true;
          const real = Math.max(1, Math.round(dmg) - m.def);
          m.hp -= real; m.hurt = 10;
          spawnFloatingText(s, m.x, m.y - 24, `-${real}`, "#e2e8f0");
          spawnParticles(s, m.x, m.y, "#e2e8f0", 8);
          !mute && sfxRef.current?.play("hit");
          syncMonsterHit(m);
          if (m.hp <= 0) { if (wsRef.current?.readyState === WebSocket.OPEN) m.hp = 1; else killMonster(m); }
        }
      });
      if (!hit) spawnFloatingText(s, cx, cy - 18, "スカッ", "#94a3b8");
      return;
    }

    // 遠距離攻撃
    const speed = p.class === "archer" ? 7.5 : 6.0;
    const color = p.class === "archer" ? "#a7f3d0" : "#f472b6";
    const dmg   = p.atk * (p.class === "archer" ? 0.75 : 0.85) + randInt(-2, 4);
    const pr    = { id: uid(), kind: "basic", x: p.x, y: p.y, vx: vx * speed, vy: vy * speed, dmg, color, life: 55, maxLife: 55, alpha: 1, pierce: false };
    s.projectiles.push(pr);
    sendSkillProjectile(pr);
    !mute && sfxRef.current?.play("skill");
  }

  // ─── スキル使用 ────────────────────────────────────────────
  function useSkill(idx) {
    const s = stateRef.current;
    if (!s) return;
    const p  = s.player;
    const sk = p.skills?.[idx];
    if (!sk) return;
    if (p.level < sk.unlock) { spawnFloatingText(s, p.x, p.y - 40, `Lv${sk.unlock}で解放`, "#94a3b8"); return; }
    if (sk.cd > 0)           return;
    if (p.mp < sk.mp)        { spawnFloatingText(s, p.x, p.y - 40, "MP不足!", "#8b5cf6"); return; }

    p.mp  -= sk.mp;
    sk.cd  = sk.maxCd;
    spawnParticles(s, p.x, p.y, sk.color || p.color, 16);
    sendParticleFx(p.x, p.y, sk.color || p.color, 16, "skillCast");
    spawnFloatingText(s, p.x, p.y - 40, sk.name + "！", sk.color || p.color);
    !mute && sfxRef.current?.play("skill");

    const { x: vx, y: vy } = dirVec(p.dir);

    if (sk.kind === "buff") {
      if (sk.name.includes("防御")) p.buffs.defUp = 360;
      if (sk.name.includes("鷹"))   p.buffs.critUp = 360;
      if (sk.name.includes("煙"))   p.buffs.evade = 300;
      spawnFloatingText(s, p.x, p.y - 60, "BUFF!", "#60a5fa");
      return;
    }
    if (sk.kind === "heal") {
      const heal = Math.round(p.atk * sk.power + randInt(6, 12));
      p.hp = Math.min(p.maxHp, p.hp + heal);
      spawnFloatingText(s, p.x, p.y - 60, `+${heal}`, "#4ade80");
      return;
    }
    if (sk.kind === "dash") {
      const dash = TILE * sk.range;
      for (let i = 1; i <= 8; i++) {
        const tx = p.x + vx * dash * i / 8;
        const ty = p.y + vy * dash * i / 8;
        if (!isPassableTile(tileAt(s.map, tx, ty).t)) break;
        p.x = clamp(tx, TILE / 2, COLS * TILE - TILE / 2);
        p.y = clamp(ty, TILE / 2, ROWS * TILE - TILE / 2);
      }
      spawnParticles(s, p.x, p.y, sk.color, 18);
      return;
    }
    if (sk.kind === "proj" || sk.kind === "slow" || sk.kind === "dot") {
      const pr = { id: uid(), kind: sk.kind === "slow" ? "slow" : "basic", x: p.x, y: p.y, vx: vx * 6.4, vy: vy * 6.4, dmg: p.atk * sk.power + randInt(-2, 6), color: sk.color, life: 80, maxLife: 80, alpha: 1, pierce: false };
      s.projectiles.push(pr);
      sendSkillProjectile(pr);
      return;
    }
    if (sk.kind === "multi") {
      const baseAng = Math.atan2(vy, vx);
      for (let i = 0; i < 3; i++) {
        const ang = baseAng + (i - 1) * 0.12;
        const pr  = { id: uid(), kind: "basic", x: p.x, y: p.y, vx: Math.cos(ang) * 7.2, vy: Math.sin(ang) * 7.2, dmg: p.atk * sk.power + randInt(-2, 4), color: sk.color, life: 70, maxLife: 70, alpha: 1, pierce: false };
        s.projectiles.push(pr);
        sendSkillProjectile(pr);
      }
      return;
    }
    if (sk.kind === "pierce") {
      const pr = { id: uid(), kind: "pierce", x: p.x, y: p.y, vx: vx * 8.0, vy: vy * 8.0, dmg: p.atk * sk.power + randInt(-2, 6), color: sk.color, life: 90, maxLife: 90, alpha: 1, pierce: true };
      s.projectiles.push(pr);
      sendSkillProjectile(pr);
      return;
    }
    // aoe（デフォルト）
    applyAOE(p.x, p.y, TILE * sk.range, p.atk * sk.power + randInt(-5, 8), sk.color, { slow: sk.name.includes("氷") });
  }

  // ─── AOEダメージ ───────────────────────────────────────────
  function applyAOE(cx, cy, radius, dmg, color, opts = {}) {
    const s = stateRef.current;
    if (!s) return;
    const p = s.player;
    let hit = false;
    s.monsters.forEach((m) => {
      if (!m.alive || dist(cx, cy, m.x, m.y) >= radius) return;
      hit = true;
      const crit = p.buffs.critUp > 0 && Math.random() < 0.22;
      const real = Math.max(1, Math.round(crit ? dmg * 1.6 : dmg) - m.def);
      m.hp -= real; m.hurt = 12;
      if (opts.slow) m.slow = 120;
      spawnFloatingText(s, m.x, m.y - 24, `${crit ? "CRIT " : ""}-${real}`, crit ? "#f97316" : color);
      spawnParticles(s, m.x, m.y, color, 10);
      sendAttackFx(m, color, "skill");
      syncMonsterHit(m);
      if (m.hp <= 0) { if (wsRef.current?.readyState === WebSocket.OPEN) m.hp = 1; else killMonster(m); }
    });
    for (let i = 0; i < 18; i++) {
      const a = (Math.PI * 2 * i) / 18;
      spawnParticles(s, cx + Math.cos(a) * radius * 0.6, cy + Math.sin(a) * radius * 0.6, color, 1);
    }
    if (!hit) spawnFloatingText(s, cx, cy - 40, "ミス！", "#94a3b8");
  }

  // ─── インベントリ操作 ─────────────────────────────────────
  function addInventoryItem(st, item, qty = 1) {
    if (!st || !item) return;
    if (item.type === "weapon") {
      if (!st.inventory.find((i) => i.type === "weapon" && i.name === item.name)) st.inventory.push({ ...item, qty: 1 });
      else spawnFloatingText(st, st.player.x, st.player.y - 45, item.name + " は所持済み", "#94a3b8");
      return;
    }
    const ex = st.inventory.find((i) => i.name === item.name && i.type !== "weapon");
    if (ex) ex.qty += qty; else st.inventory.push({ ...item, qty });
  }

  function useItem(idx) {
    const s = stateRef.current;
    if (!s) return;
    const item = s.inventory[idx];
    if (!item || item.qty <= 0) return;
    const p = s.player;
    if (item.type === "weapon") { equipWeapon(item); return; }
    if (item.effect.hp) p.hp = Math.min(p.maxHp, p.hp + item.effect.hp);
    if (item.effect.mp) p.mp = Math.min(p.maxMp, p.mp + item.effect.mp);
    item.qty--;
    spawnFloatingText(s, p.x, p.y - 40, `${item.name}使用！`, "#4ade80");
    spawnParticles(s, p.x, p.y, "#4ade80", 10);
    if (item.qty === 0) s.inventory.splice(idx, 1);
  }

  function equipWeapon(item) {
    const s = stateRef.current;
    if (!s || item.type !== "weapon") return;
    const p = s.player;
    if (item.classReq && p.class !== item.classReq) {
      const label = { warrior:"戦士", mage:"魔法使い", archer:"弓使い", rogue:"盗賊", healer:"聖職者" }[item.classReq] || item.classReq;
      spawnFloatingText(s, p.x, p.y - 45, label + "専用装備!", "#f87171");
      return;
    }
    p.atk = Math.max(1, p.atk - (p.weapon?.atk || 0) + (item.atk || 0));
    p.weapon = { name: item.name, icon: item.icon, atk: item.atk || 0, rarity: item.rarity || "common" };
    spawnFloatingText(s, p.x, p.y - 45, item.name + " 装備! ATK+" + (item.atk || 0), "#fbbf24");
    spawnParticles(s, p.x, p.y, "#fbbf24", 14);
  }

  function buyItem(item) {
    const s = stateRef.current;
    if (!s) return;
    const p = s.player;
    if (!p.inShop) { spawnFloatingText(s, p.x, p.y - 40, "建物に入ってね", "#94a3b8"); return; }
    if (p.gold < item.price) { spawnFloatingText(s, p.x, p.y - 40, "お金が足りない", "#ef4444"); return; }
    p.gold -= item.price;
    addInventoryItem(s, item, 1);
    spawnFloatingText(s, p.x, p.y - 40, `${item.name}購入！`, "#ffd700");
    !mute && sfxRef.current?.play("coin");
  }

  // ─── ダンジョン遷移 ────────────────────────────────────────
  function enterDungeon() {
    const s = stateRef.current;
    if (!s) return;
    if (!s.dungeon) {
      const dg = generateDungeonMap(uid());
      s.dungeon = { map: dg.map, entry: dg.entry, exit: dg.exit, monsters: spawnMonsters(dg.map, "dungeon") };
    }
    if (s.serverWorld?.dungeonMap) {
      s.dungeon.map   = s.serverWorld.dungeonMap;
      s.dungeon.entry = s.serverWorld.dungeonEntry || s.dungeon.entry;
      s.dungeon.exit  = s.serverWorld.dungeonExit  || s.dungeon.exit;
      if (Array.isArray(s.serverWorld.dungeonChests)) {
        s.dungeon.chests = s.serverWorld.dungeonChests.map((ch) => ({ id: ch.id, x: ch.x, y: ch.y, opened: !!ch.opened, reward: ch.reward }));
      }
    }
    s.mode = "dungeon"; s.map = s.dungeon.map; s.monsters = s.dungeon.monsters;
    s.chests = s.dungeon.chests || [];
    const { x, y } = s.dungeon.entry;
    s.player.x = x * TILE + TILE / 2;
    s.player.y = y * TILE + TILE / 2;
    s.chat.push({ from: "システム", text: "ダンジョンへ入った！" });
    if (s.chat.length > 30) s.chat.shift();
  }

  function exitDungeon() {
    const s = stateRef.current;
    if (!s) return;
    s.mode = "field"; s.map = s.field.map; s.monsters = s.field.monsters; s.chests = s.field.chests || [];
    s.player.x = 24 * TILE + TILE / 2;
    s.player.y = 17 * TILE + TILE / 2;
    s.chat.push({ from: "システム", text: "拠点へ戻った。" });
    if (s.chat.length > 30) s.chat.shift();
  }

  // ─── チャット送信 ──────────────────────────────────────────
  function sendChat(msg) {
    const s = stateRef.current;
    if (!s) return;
    const t = msg.trim();
    if (!t) return;
    s.chat.push({ from: s.player.name, text: t });
    if (s.chat.length > 30) s.chat.shift();
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "chat", from: s.player.name, text: t }));
    }
  }

  // ─── サーバー通信ヘルパー ─────────────────────────────────
  function syncMonsterHit(m) {
    if (!m || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    sendAttackFx(m, "#e2e8f0", "melee");
    const dmg = Math.max(1, Math.round((m._lastHp ?? m.maxHp ?? 1) - (m.hp ?? 0)));
    wsRef.current.send(JSON.stringify({ type: "hitMonster", id: m.id, dmg }));
    m._lastHp = m.hp;
  }

  function sendAttackFx(target, color = "#fbbf24", kind = "skill") {
    const st = stateRef.current;
    if (!st || !target || wsRef.current?.readyState !== WebSocket.OPEN) return;
    const p = st.player;
    wsRef.current.send(JSON.stringify({ type: "attackFx", id: onlineIdRef.current, mode: st.mode || "field", kind, x: p.x, y: p.y, tx: target.x, ty: target.y, color, count: kind === "projectile" ? 14 : 18 }));
  }

  function sendSkillProjectile(pr) {
    const st = stateRef.current;
    if (!st || !pr || wsRef.current?.readyState !== WebSocket.OPEN) return;
    if (!Number.isFinite(pr.vx) || !Number.isFinite(pr.vy)) return;
    wsRef.current.send(JSON.stringify({ type: "skillProjectile", id: onlineIdRef.current, mode: st.mode || "field", x: pr.x, y: pr.y, vx: pr.vx, vy: pr.vy, color: pr.color || "#fbbf24", life: Math.min(90, pr.maxLife || 60), size: pr.size || 5, kind: pr.kind || "projectile" }));
  }

  function sendParticleFx(x, y, color = "#fbbf24", count = 10, kind = "fx") {
    const st = stateRef.current;
    if (!st || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "particleFx", id: onlineIdRef.current, mode: st.mode || "field", x, y, color, count, kind }));
  }

  // ─── サーバーワールド同期 ─────────────────────────────────
  function normalizeRemotePlayer(pl) {
    if (!pl) return pl;
    const d = Number(pl.dir);
    return { ...pl, dir: Number.isFinite(d) ? d : DIR.DOWN, mode: pl.mode || "field" };
  }

  function monsterFromServer(sm, prev = null) {
    const type  = MONSTER_TYPES[sm.typeIndex ?? 0] || MONSTER_TYPES[0];
    const hp    = sm.hp ?? sm.maxHp ?? type.hp;
    const oldHp = prev?._lastHp ?? prev?.hp ?? hp;
    return { id: sm.id, ...type, level: sm.level || 1, maxHp: sm.maxHp || type.hp, hp, x: sm.x || TILE, y: sm.y || TILE, tx: sm.x || TILE, ty: sm.y || TILE, alive: !!sm.alive, hurt: hp < oldHp ? 12 : (prev?.hurt || 0), slow: 0, dot: 0, moveTimer: 999999, serverOwned: true, _lastHp: hp, mode: sm.mode || "field" };
  }

  function applyServerWorld(msg) {
    const st = stateRef.current; if (!st) return;
    if (st.mode === "field" && Array.isArray(msg.fieldMonsters)) {
      const prev = new Map((st.monsters || []).map((m) => [String(m.id), m]));
      st.field.monsters = msg.fieldMonsters.map((sm) => monsterFromServer(sm, prev.get(String(sm.id))));
      st.monsters = st.field.monsters;
    }
    if (st.mode === "dungeon") {
      if (Array.isArray(msg.dungeonMap)) { st.map = msg.dungeonMap; if (!st.dungeon) st.dungeon = {}; st.dungeon.map = msg.dungeonMap; }
      if (Array.isArray(msg.dungeonMonsters)) {
        const prev = new Map((st.monsters || []).map((m) => [String(m.id), m]));
        st.monsters = msg.dungeonMonsters.map((sm) => monsterFromServer(sm, prev.get(String(sm.id))));
        if (!st.dungeon) st.dungeon = {};
        st.dungeon.monsters = st.monsters;
      }
    }
    if (Array.isArray(msg.fieldChests) && st.mode === "field") {
      st.field.chests = msg.fieldChests.map((ch) => ({ id: ch.id, x: ch.x, y: ch.y, opened: !!ch.opened, reward: ch.reward }));
      st.chests = st.field.chests;
    }
    if (Array.isArray(msg.dungeonChests) && st.mode === "dungeon") {
      st.chests = msg.dungeonChests.map((ch) => ({ id: ch.id, x: ch.x, y: ch.y, opened: !!ch.opened, reward: ch.reward }));
      if (!st.dungeon) st.dungeon = {};
      st.dungeon.chests = st.chests;
    }
  }

  function applyReward(st, msg) {
    if (!st || !msg) return;
    const p = st.player;
    p.exp  += safeNum(msg.exp);
    p.gold += safeNum(msg.gold);
    if (msg.exp || msg.gold) spawnFloatingText(st, p.x, p.y - 55, "+" + msg.exp + "EXP +" + msg.gold + "G", "#ffd700");
    while (p.exp >= p.expToNext) {
      p.exp -= p.expToNext; p.level++;
      p.expToNext = Math.floor(p.expToNext * 1.5);
      p.maxHp += 12; p.hp = p.maxHp; p.maxMp += 8; p.mp = p.maxMp; p.atk += 3; p.def += 2;
      spawnFloatingText(st, p.x, p.y - 75, "LEVEL UP!", "#a78bfa");
    }
  }

  function applyChestReward(st, msg) {
    if (!st || !msg?.reward) return;
    const r = msg.reward, p = st.player;
    const key = String(msg.chestId || "") + ":" + JSON.stringify(r);
    if (!window.__chestSeen) window.__chestSeen = {};
    if (msg.chestId && window.__chestSeen[key]) return;
    if (msg.chestId) window.__chestSeen[key] = Date.now();
    if (r.kind === "gold") { p.gold += safeNum(r.gold); spawnFloatingText(st, p.x, p.y - 65, "+" + r.gold + "G", "#ffd700"); return; }
    if (r.kind === "item")   { const item = ITEM_TYPES[r.itemIndex || 0] || ITEM_TYPES[0]; if (item) { addInventoryItem(st, item, r.qty || 1); spawnFloatingText(st, p.x, p.y - 65, item.name + " GET", "#4ade80"); } return; }
    if (r.kind === "weapon") { const w = WEAPON_TYPES[r.weaponIndex || 0] || WEAPON_TYPES[0]; if (w) { addInventoryItem(st, w, 1); spawnFloatingText(st, p.x, p.y - 65, w.name + " GET", "#fbbf24"); } return; }
    if (r.item)              { addInventoryItem(st, r.item, r.item.qty || 1); spawnFloatingText(st, p.x, p.y - 65, (r.item.name || "ITEM") + " GET", "#4ade80"); }
  }

  // ─── render ────────────────────────────────────────────────
  function render(ctx) {
    const s = stateRef.current;
    if (!s) return;
    const p   = s.player;
    const cam = s.camera;

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, BASE_W, BASE_H);
    if (s.mode === "dungeon") { ctx.fillStyle = "#05070f"; ctx.fillRect(0, 0, BASE_W, BASE_H); }

    // タイル描画
    const sc = Math.floor(cam.x / TILE), sr = Math.floor(cam.y / TILE);
    const ec = Math.min(COLS, sc + VIEW_COLS + 2), er = Math.min(ROWS, sr + VIEW_ROWS + 2);
    for (let r = sr; r < er; r++) {
      for (let c = sc; c < ec; c++) {
        const tt = s.map[r][c];
        const sx = c * TILE - cam.x, sy = r * TILE - cam.y;
        ctx.fillStyle = tileColor(tt, r, c);
        ctx.fillRect(sx, sy, TILE, TILE);
        drawEnhancedTile(ctx, tt, sx, sy, r, c, s.tick, s.map);
      }
    }

    // 宝箱
    (s.chests || []).forEach((ch) => {
      if (ch.opened) return;
      const x = ch.x - cam.x, y = ch.y - cam.y;
      if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
      const bob = Math.sin(s.tick * 0.07) * 2;
      ctx.fillStyle = "rgba(255,215,0,0.95)";
      ctx.beginPath(); ctx.roundRect(x - 11, y - 10 + bob, 22, 16, 4); ctx.fill();
      ctx.fillStyle = "#92400e";
      ctx.fillRect(x - 11, y - 3 + bob, 22, 3);
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath(); ctx.arc(x, y - 1 + bob, 3, 0, Math.PI * 2); ctx.fill();
    });

    // モンスター
    s.monsters.forEach((m) => {
      if (!m.alive) return;
      const x  = m.x - cam.x, y = m.y - cam.y;
      const sz = TILE * m.size;
      const phase = typeof m.id === "number" ? m.id : String(m.id || "").split("").reduce((a, ch) => a + ch.charCodeAt(0), 0);
      const bob   = Math.sin(s.tick * 0.08 + phase) * 2;
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath(); ctx.ellipse(x, y + sz * 0.35, sz * 0.42, sz * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      drawMonster(ctx, m, x, y + bob - sz * 0.08, sz, s.tick);
      if ((m.family || "") === "dragon") drawDragonFace(ctx, x, y + bob - sz * 0.08, sz);
    });

    // リモートプレイヤー
    Object.values(remotePlayersRef.current || {}).forEach((op) => {
      if ((op.mode || "field") !== (s.mode || "field")) return;
      const x = op.x - cam.x, y = op.y - cam.y;
      if (x < -TILE || x > BASE_W + TILE || y < -TILE || y > BASE_H + TILE) return;
      drawSprite12(ctx, x, y, 3, op.dir ?? DIR.DOWN, op.animFrame ?? 0, classPalette(op.class || "warrior"));
      drawName(ctx, x, y, op.name || "Player", op.level || 1, false);
    });

    // 自プレイヤー
    const px = p.x - cam.x, py = p.y - cam.y;
    const blink = p.invincible === 0 || p.invincible % 6 < 3;
    if (blink) { drawSprite12(ctx, px, py, 3, p.dir, p.animFrame, classPalette(p.class)); drawName(ctx, px, py, p.name, p.level, true); }

    // リモート投射物
    (s.remoteProjectiles || []).forEach((rp) => {
      if (rp.life <= 0) return;
      const x = rp.x - cam.x, y = rp.y - cam.y;
      ctx.globalAlpha = rp.alpha;
      ctx.fillStyle = rp.color;
      ctx.beginPath(); ctx.arc(x, y, rp.size || 4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    });

    // ローカル投射物
    s.projectiles.forEach((pr) => {
      const x = pr.x - cam.x, y = pr.y - cam.y;
      ctx.globalAlpha = pr.alpha;
      ctx.fillStyle   = pr.color;
      ctx.beginPath(); ctx.arc(x, y, pr.kind === "pierce" ? 6 : 4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    });

    // パーティクル
    s.particles.forEach((pt) => {
      ctx.globalAlpha = pt.alpha;
      ctx.fillStyle   = pt.color;
      ctx.beginPath(); ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    });

    // フローティングテキスト
    s.floatingTexts.forEach((ft) => {
      ctx.globalAlpha  = ft.alpha;
      ctx.font         = "bold 16px 'Noto Sans JP', sans-serif";
      ctx.textAlign    = "center";
      ctx.fillStyle    = ft.color;
      ctx.strokeStyle  = "rgba(0,0,0,0.7)";
      ctx.lineWidth    = 3;
      ctx.strokeText(ft.text, ft.x - cam.x, ft.y - cam.y);
      ctx.fillText(ft.text, ft.x - cam.x, ft.y - cam.y);
      ctx.globalAlpha  = 1;
    });

    if (p.inTown && s.mode === "field") { ctx.fillStyle = "rgba(255,215,0,0.06)"; ctx.fillRect(0, 0, BASE_W, BASE_H); }
  }

  function drawName(ctx, x, y, name, level, isPlayer) {
    ctx.font         = `bold ${isPlayer ? 13 : 11}px 'Noto Sans JP', sans-serif`;
    ctx.textAlign    = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle    = isPlayer ? "#fff" : "#e2e8f0";
    ctx.strokeStyle  = "rgba(0,0,0,0.9)";
    ctx.lineWidth    = 3;
    const text = `Lv${level} ${name}`;
    ctx.strokeText(text, x, y - TILE * 0.8);
    ctx.fillText(text,   x, y - TILE * 0.8);
  }

  function renderMiniMap() {
    const s  = stateRef.current;
    const cv = miniRef.current;
    if (!s || !cv) return;
    const ctx = cv.getContext("2d");
    const w = cv.width, h = cv.height;
    ctx.clearRect(0, 0, w, h);
    const px = w / COLS, py = h / ROWS;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        ctx.fillStyle = tileColor(s.map[r][c], r, c);
        ctx.fillRect(c * px, r * py, px, py);
      }
    if (s.chests) {
      ctx.fillStyle = "rgba(251,191,36,0.9)";
      s.chests.forEach((ch) => { if (!ch.opened) ctx.fillRect((ch.x / (COLS * TILE)) * w - 1, (ch.y / (ROWS * TILE)) * h - 1, 3, 3); });
    }
    ctx.fillStyle = "rgba(239,68,68,0.85)";
    s.monsters.forEach((m) => { if (m.alive) ctx.fillRect((m.x / (COLS * TILE)) * w - 1, (m.y / (ROWS * TILE)) * h - 1, 2, 2); });
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath(); ctx.arc((s.player.x / (COLS * TILE)) * w, (s.player.y / (ROWS * TILE)) * h, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2; ctx.strokeRect(0, 0, w, h);
  }

  // ─── 画面 ─────────────────────────────────────────────────
  if (screen === "title") return (
    <div style={{ width: "100vw", height: "100vh", display: "grid", placeItems: "center", background: "#050816", color: "#fff" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 56, marginBottom: 10 }}>⚔️🌍🗺️</div>
        <h1 style={{ margin: 0, fontWeight: 900, letterSpacing: "0.08em" }}>ETERNAL QUEST</h1>
        <p style={{ color: "#94a3b8", marginTop: 10 }}>移動 WASD/矢印｜攻撃 Space｜スキル 1〜4</p>
        <button onClick={() => setScreen("charselect")} style={btnStyle("#7c3aed")}>スタート</button>
      </div>
    </div>
  );

  if (screen === "charselect") return (
    <div style={{ width: "100vw", height: "100vh", display: "grid", placeItems: "center", background: "linear-gradient(160deg,#0f0f2a,#1a1040)", color: "#fff" }}>
      <div style={{ width: "min(900px,95vw)" }}>
        <h2 style={{ margin: "0 0 10px", fontWeight: 900 }}>キャラクター作成</h2>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
          <label style={{ color: "#94a3b8" }}>名前：</label>
          <input value={playerName} onChange={(e) => setPlayerName(e.target.value)} style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.08)", color: "#fff" }} />
          <button onClick={() => setMute((v) => !v)} style={btnStyle("rgba(255,255,255,0.08)", true)}>{mute ? "🔇" : "🔊"} 効果音</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12 }}>
          {classKeys.map((k) => {
            const cls = CLASSES[k], sel = selectedClass === k;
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
          <button disabled={!selectedClass} onClick={() => { initGame(selectedClass); setScreen("game"); }} style={{ ...btnStyle(selectedClass ? CLASSES[selectedClass].color : "#333"), opacity: selectedClass ? 1 : 0.6 }}>冒険開始！</button>
        </div>
      </div>
    </div>
  );

  if (screen === "gameover") return (
    <div style={{ width: "100vw", height: "100vh", display: "grid", placeItems: "center", background: "radial-gradient(circle at 50% 40%, #2b0a12, #06020a 70%)", color: "#fff" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 64, marginBottom: 10 }}>☠️</div>
        <h2 style={{ margin: 0, fontSize: 40, color: "#fb7185", letterSpacing: "0.1em" }}>GAME OVER</h2>
        <div style={{ color: "#94a3b8", marginTop: 10 }}>リトライしてね</div>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 14 }}>
          <button onClick={() => { initGame(selectedClass || "warrior"); setScreen("game"); }} style={btnStyle("#ef4444")}>リトライ</button>
          <button onClick={() => setScreen("title")} style={btnStyle("rgba(255,255,255,0.08)", true)}>タイトル</button>
        </div>
      </div>
    </div>
  );

  // ─── ゲーム画面 ────────────────────────────────────────────
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  return (
    <div style={{ width: "100vw", height: "100vh", display: "flex", background: "#000", overflow: "hidden", fontFamily: "'Noto Sans JP', sans-serif", color: "#e2e8f0" }}>
      {/* キャンバスエリア */}
      <div style={{ position: "relative", padding: 10 }}>
        <div style={{ position: "relative", width: BASE_W * view.scale, height: BASE_H * view.scale }}>
          <canvas ref={canvasRef} style={{ width: BASE_W * view.scale, height: BASE_H * view.scale, imageRendering: "pixelated", display: "block", background: "#000", borderRadius: 12, boxShadow: "0 12px 40px rgba(0,0,0,0.35)" }} />
          <canvas ref={miniRef} width={150} height={110} style={{ position: "absolute", top: 10, left: 10, borderRadius: 10, background: "rgba(0,0,0,0.35)", border: "1px solid rgba(255,255,255,0.18)" }} />
        </div>
        <div style={{ color: "#94a3b8", fontSize: 11, marginTop: 6 }}>移動: WASD/矢印 ｜ 攻撃: Space ｜ スキル: 1〜4</div>
      </div>

      {/* モバイルチャット */}
      {ui && isMobile && (
        <details style={{ position: "fixed", left: 10, bottom: 198, zIndex: 10000, color: "#fff" }}>
          <summary style={{ listStyle: "none", width: 42, height: 34, borderRadius: 14, display: "grid", placeItems: "center", background: "rgba(124,58,237,0.88)", border: "1px solid rgba(255,255,255,0.22)", fontWeight: 900, fontSize: 18 }}>💬</summary>
          <div style={{ width: "min(320px,86vw)", marginBottom: 6, padding: 8, borderRadius: 12, background: "rgba(0,0,0,0.68)", border: "1px solid rgba(255,255,255,0.16)" }}>
            <div style={{ maxHeight: 72, overflowY: "auto", fontSize: 11, marginBottom: 6 }}>
              {(ui.chat || []).slice(-4).map((c, i) => <div key={i}><span style={{ color: "#93c5fd", fontWeight: 900 }}>{c.from}:</span> {c.text}</div>)}
            </div>
            <div style={{ display: "flex", gap: 5 }}>
              <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { sendChat(chatInput); setChatInput(""); } }} placeholder="チャット..." style={{ flex: 1, padding: "7px 9px", borderRadius: 9, border: "1px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.10)", color: "#fff", fontSize: 12 }} />
              <button onPointerDown={(e) => { e.preventDefault(); sendChat(chatInput); setChatInput(""); }} style={{ padding: "7px 10px", borderRadius: 9, border: "none", background: "#7c3aed", color: "#fff", fontSize: 12, fontWeight: 900 }}>送</button>
            </div>
          </div>
        </details>
      )}

      {/* モバイルステータスHUD */}
      {ui && isMobile && (
        <div style={{ position: "fixed", left: 10, right: 10, bottom: ui.inShop ? 250 : 234, zIndex: 9998, padding: "6px 9px", borderRadius: 14, background: "rgba(0,0,0,0.52)", border: "1px solid rgba(255,255,255,0.16)", backdropFilter: "blur(6px)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 900, marginBottom: 4 }}>
            <span>Lv{ui.level} {playerName}</span>
            {ui.weapon && <span style={{ color: "#fbbf24" }}>{ui.weapon.icon} +{ui.weapon.atk}</span>}
            <span style={{ marginLeft: "auto", color: "#ffd700" }}>💰{ui.gold}G</span>
          </div>
          {[["HP", ui.hp, ui.maxHp, ui.hp/ui.maxHp > 0.5 ? "#4ade80" : ui.hp/ui.maxHp > 0.25 ? "#fbbf24" : "#ef4444"], ["MP", ui.mp, ui.maxMp, "#818cf8"], ["EXP", ui.exp, ui.expToNext, "#f97316"]].map(([label, cur, max, color]) => (
            <div key={label} style={{ display: "grid", gridTemplateColumns: "32px 1fr 42px", alignItems: "center", gap: 5, margin: "2px 0", fontSize: 10 }}>
              <span style={{ color: "#cbd5e1", fontWeight: 800 }}>{label}</span>
              <div style={{ height: 7, borderRadius: 999, background: "rgba(255,255,255,0.10)", overflow: "hidden" }}>
                <div style={{ width: Math.max(0, Math.min(100, (cur / (max || 1)) * 100)) + "%", height: "100%", background: color, borderRadius: 999 }} />
              </div>
              <span style={{ textAlign: "right", color: "#cbd5e1" }}>{cur}/{max}</span>
            </div>
          ))}
          <div style={{ display: "flex", gap: 6, marginTop: 4, overflowX: "auto" }}>
            {(ui.inventory || []).map((it, i) => (
              <button key={i} onPointerDown={(e) => { e.preventDefault(); useItem(i); }} style={{ minWidth: 34, height: 34, borderRadius: 10, border: "1px solid rgba(255,255,255,0.16)", background: "rgba(255,255,255,0.09)", color: "#fff", fontSize: 17, position: "relative" }}>
                {it.icon}<span style={{ position: "absolute", right: 3, bottom: 1, fontSize: 9, color: "#ffd700", fontWeight: 900 }}>{it.type === "weapon" ? "+" + it.atk : "x" + it.qty}</span>
              </button>
            ))}
            <span style={{ marginLeft: "auto", fontSize: 10, color: onlineStatus === "online" ? "#4ade80" : "#94a3b8", whiteSpace: "nowrap" }}>ONLINE: {onlineStatus}</span>
          </div>
          {ui.inShop && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6, marginTop: 6 }}>
              {ITEM_TYPES.map((it, i) => (
                <button key={i} onPointerDown={(e) => { e.preventDefault(); buyItem(it); }} style={{ minHeight: 34, borderRadius: 10, border: "1px solid rgba(255,215,0,0.25)", background: "rgba(255,215,0,0.10)", color: "#fff", fontSize: 11, fontWeight: 900 }}>
                  <span style={{ fontSize: 15 }}>{it.icon}</span> {it.price}G
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* モバイルコントロール */}
      {isMobile && (
        <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 9999, display: "flex", justifyContent: "space-between", alignItems: "flex-end", padding: "0 14px 12px", pointerEvents: "none" }}>
          <div style={{ pointerEvents: "auto", display: "grid", gridTemplateColumns: "repeat(3,54px)", gridTemplateRows: "repeat(3,54px)", gap: 4 }}>
            <div /><button style={mobileBtnStyle()} onPointerDown={(e)=>{e.preventDefault();keysRef.current["ArrowUp"]=true}} onPointerUp={(e)=>{e.preventDefault();keysRef.current["ArrowUp"]=false}} onPointerCancel={(e)=>{e.preventDefault();keysRef.current["ArrowUp"]=false}}>▲</button><div />
            <button style={mobileBtnStyle()} onPointerDown={(e)=>{e.preventDefault();keysRef.current["ArrowLeft"]=true}} onPointerUp={(e)=>{e.preventDefault();keysRef.current["ArrowLeft"]=false}} onPointerCancel={(e)=>{e.preventDefault();keysRef.current["ArrowLeft"]=false}}>◀</button><div /><button style={mobileBtnStyle()} onPointerDown={(e)=>{e.preventDefault();keysRef.current["ArrowRight"]=true}} onPointerUp={(e)=>{e.preventDefault();keysRef.current["ArrowRight"]=false}} onPointerCancel={(e)=>{e.preventDefault();keysRef.current["ArrowRight"]=false}}>▶</button>
            <div /><button style={mobileBtnStyle()} onPointerDown={(e)=>{e.preventDefault();keysRef.current["ArrowDown"]=true}} onPointerUp={(e)=>{e.preventDefault();keysRef.current["ArrowDown"]=false}} onPointerCancel={(e)=>{e.preventDefault();keysRef.current["ArrowDown"]=false}}>▼</button><div />
          </div>
          <div style={{ pointerEvents: "auto", display: "grid", gridTemplateColumns: "repeat(2,62px)", gap: 6, padding: 8, borderRadius: 16, background: "rgba(0,0,0,0.45)", border: "1px solid rgba(255,255,255,0.2)" }}>
            <button style={{ ...mobileActionBtnStyle(), gridColumn:"1/span 2", background:"rgba(239,68,68,0.82)", height:58, padding:"6px 7px", display:"flex", flexDirection:"column", justifyContent:"center", alignItems:"center" }} onPointerDown={(e)=>{e.preventDefault();basicAttack()}}>
              <div style={{fontSize:13,lineHeight:"14px"}}>ATK</div>
              <MobileCdBar info={getAttackCdInfo(ui, BASIC_ATTACK_CD_MS)} color="#f87171" />
            </button>
            {[0,1,2,3].map((i) => (
              <button key={i} style={{...mobileActionBtnStyle(),height:58,padding:"6px 7px",display:"flex",flexDirection:"column",justifyContent:"center",alignItems:"center"}} onPointerDown={(e)=>{e.preventDefault();useSkill(i)}}>
                <div style={{fontSize:13,lineHeight:"14px"}}>S{i+1}</div>
                <MobileCdBar info={getSkillCdInfo(ui, i)} color={ui?.skills?.[i]?.color||"#a78bfa"} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* サイドパネル */}
      <div ref={panelRef} style={{ width: 320, height: "100vh", overflowY: "auto", padding: 12, background: "rgba(5,5,20,0.95)", borderLeft: "1px solid rgba(255,255,255,0.08)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ fontWeight: 900 }}>{playerName}</div>
            {ui && <div style={{ color: "#ffd700", fontWeight: 900 }}>💰{ui.gold}G</div>}
          </div>
          <button onClick={() => setMute((v) => !v)} style={btnStyle("rgba(255,255,255,0.08)", true)}>{mute ? "🔇" : "🔊"}</button>
        </div>

        {ui && (
          <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: 12, marginBottom: 10 }}>
            <BarUI label="HP"  cur={ui.hp}  max={ui.maxHp}  color={ui.hp/ui.maxHp > 0.5 ? "#4ade80" : ui.hp/ui.maxHp > 0.25 ? "#fbbf24" : "#ef4444"} />
            <BarUI label="MP"  cur={ui.mp}  max={ui.maxMp}  color="#818cf8" />
            <BarUI label="EXP" cur={ui.exp} max={ui.expToNext} color="#f97316" />
          </div>
        )}

        {ui && (
          <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: 12, marginBottom: 10 }}>
            <div style={{ fontSize: 11, color: "#64748b", marginBottom: 8 }}>スキル [1][2][3][4]</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 8 }}>
              {ui.skills.map((sk, i) => (
                <button key={i} onClick={() => useSkill(i)} style={btnStyle(sk.color)}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>[{i+1}] {sk.name}</span>
                    <span style={{ color: "#94a3b8" }}>{sk.mp}MP</span>
                  </div>
                  <div style={{ fontSize: 10, marginTop: 4, color: sk.cd > 0 ? "#ef4444" : "#4ade80" }}>{sk.cd > 0 ? `CT:${Math.ceil(sk.cd/60)}s` : "OK"}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {ui && (
          <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: 12, marginBottom: 10 }}>
            <div style={{ fontSize: 11, color: "#64748b", marginBottom: 8 }}>インベントリ（クリックで使用）</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {ui.inventory.map((it, i) => (
                <button key={i} onClick={() => useItem(i)} style={{ width: 48, height: 48, borderRadius: 12, border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.06)", cursor: "pointer", position: "relative", fontSize: 20 }}>
                  {it.icon}<span style={{ position: "absolute", right: 6, bottom: 3, fontSize: 10, color: "#ffd700", fontWeight: 900 }}>{it.type==="weapon"?"+"+it.atk:"x"+it.qty}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {ui?.inShop && (
          <div style={{ background: "rgba(255,215,0,0.06)", borderRadius: 12, padding: 12, border: "1px solid rgba(255,215,0,0.2)", marginBottom: 10 }}>
            <div style={{ fontSize: 12, color: "#ffd700", fontWeight: 900, marginBottom: 8 }}>🏪 雑貨屋</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {ITEM_TYPES.map((it, i) => (
                <button key={i} onClick={() => buyItem(it)} style={{ ...btnStyle("rgba(255,255,255,0.08)", true), display: "flex", alignItems: "center", gap: 8, justifyContent: "space-between" }}>
                  <span style={{ fontSize: 18 }}>{it.icon}</span>
                  <span style={{ flex: 1, textAlign: "left" }}>{it.name}</span>
                  <span style={{ color: "#ffd700", fontWeight: 900 }}>{it.price}G</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {ui && (
          <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: 12 }}>
            <div style={{ fontSize: 11, color: "#64748b", marginBottom: 8 }}>💬 チャット <span style={{ color: onlineStatus === "online" ? "#4ade80" : "#94a3b8" }}>({onlineStatus})</span></div>
            <div style={{ maxHeight: 140, overflowY: "auto", fontSize: 11, marginBottom: 8 }}>
              {ui.chat.map((c, i) => <div key={i}><span style={{ color: "#818cf8", fontWeight: 900 }}>{c.from}：</span><span style={{ color: "#cbd5e1" }}>{c.text}</span></div>)}
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { sendChat(chatInput); setChatInput(""); } }} placeholder="メッセージ..." style={{ flex: 1, padding: "8px 10px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.06)", color: "#fff" }} />
              <button onClick={() => { sendChat(chatInput); setChatInput(""); }} style={btnStyle("#7c3aed")}>送信</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── タイル装飾描画（App内でのみ使用） ───────────────────────
function drawEnhancedTile(ctx, tt, sx, sy, r, c, tick, map) {
  if (tt === TILE_TYPES.GRASS && (r * 11 + c * 7) % 3 === 0) {
    ctx.fillStyle = "rgba(190,255,190,0.08)";
    ctx.fillRect(sx + 6, sy + 9, 2, 7); ctx.fillRect(sx + 10, sy + 7, 2, 9); ctx.fillRect(sx + 26, sy + 24, 2, 8);
  }
  if (tt === TILE_TYPES.ROAD) {
    ctx.fillStyle = "rgba(100,70,30,0.16)";
    if ((r + c) % 2 === 0) ctx.fillRect(sx + 4, sy + 13, 32, 2);
    if ((r * 3 + c) % 4 === 0) { ctx.fillRect(sx + 8, sy + 26, 4, 3); ctx.fillRect(sx + 26, sy + 8, 3, 3); }
  }
  if (tt === TILE_TYPES.TOWN || tt === TILE_TYPES.FLOOR) {
    ctx.strokeStyle = "rgba(0,0,0,0.12)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sx, sy + 20); ctx.lineTo(sx + TILE, sy + 20); ctx.moveTo(sx + 20, sy); ctx.lineTo(sx + 20, sy + TILE); ctx.stroke();
  }
  if (tt === TILE_TYPES.WALL) {
    ctx.fillStyle = "rgba(255,255,255,0.07)"; ctx.fillRect(sx + 4, sy + 4, TILE - 8, 5);
    ctx.fillStyle = "rgba(0,0,0,0.20)";       ctx.fillRect(sx + 4, sy + TILE - 8, TILE - 8, 4);
  }
  if (tt === TILE_TYPES.DOOR) {
    ctx.fillStyle = "rgba(255,220,120,0.30)"; ctx.fillRect(sx + 8, sy + 6, TILE - 16, TILE - 12);
    ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(sx + TILE / 2 + 6, sy + TILE / 2, 3, 3);
  }
  if (tt === TILE_TYPES.WATER) {
    const w1 = Math.sin(tick * 0.05 + r + c) * 3, w2 = Math.cos(tick * 0.04 + r * 2 + c) * 2;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(sx + 4 + w1, sy + 12, TILE - 10, 2); ctx.fillRect(sx + 8 - w2, sy + 29, TILE - 16, 2);
  }
  if (tt === TILE_TYPES.DUNGEON_WALL) {
    ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(sx, sy + TILE - 8, TILE, 8);
    ctx.strokeStyle = "rgba(255,255,255,0.05)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sx + 6, sy + 10); ctx.lineTo(sx + 18, sy + 12); ctx.moveTo(sx + 22, sy + 25); ctx.lineTo(sx + 34, sy + 21); ctx.stroke();
    for (const [dc, dr] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nc >= 0 && nr < ROWS && nc < COLS && map[nr][nc] === TILE_TYPES.DUNGEON_FLOOR) {
        ctx.strokeStyle = "rgba(148,163,184,0.25)"; ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2); break;
      }
    }
  }
  if (tt === TILE_TYPES.DUNGEON_FLOOR) {
    ctx.strokeStyle = "rgba(255,255,255,0.08)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sx, sy + 20); ctx.lineTo(sx + TILE, sy + 20); ctx.moveTo(sx + 20, sy); ctx.lineTo(sx + 20, sy + TILE); ctx.stroke();
    if ((r * 19 + c * 5) % 6 === 0) { ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.fillRect(sx + 10, sy + 12, 5, 3); }
  }
  if (tt === TILE_TYPES.DUNGEON_ENTRANCE) {
    const pulse = 0.5 + 0.5 * Math.sin(tick * 0.08);
    ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.beginPath(); ctx.arc(sx + TILE / 2, sy + TILE / 2, TILE / 2 - 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(167,139,250,${0.45 + pulse * 0.35})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sx + TILE / 2, sy + TILE / 2, 12 + pulse * 4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.90)"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("DGN", sx + TILE / 2, sy + TILE / 2 - 4); ctx.fillText("v", sx + TILE / 2, sy + TILE / 2 + 9);
  }
}
