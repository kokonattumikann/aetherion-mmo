# Aetherion MMO - ファイルガイド

※このファイルは2026年7月にコードの整理・バグ修正を行った際に、実際のファイル構成に合わせて書き直しました。
　行番号は今後の編集で簡単にズレるため、「どのファイルに何があるか」だけを書いています。

## 触っていいファイル・触らないファイル

```
aetherion-mmo/
│
├── 🟢 src/constants.js          ← ゲームバランスの数値。ここを一番よく触る
├── 🟢 src/App.jsx               ← ゲームの中心ロジック（状態管理・戦闘・通信・画面）
├── 🟢 src/render/               ← 描画専用（タイル・モンスター・プレイヤー・UI部品）
├── 🟢 src/utils/                ← マップ生成・モンスター湧き・便利関数
├── 🟢 server.cjs                ← マルチプレイ用サーバー処理
│
├── 🟡 vite.config.js            ← 基本触らない。ポート変更時のみ
├── 🟡 package.json              ← 基本触らない。npm installに使う
│
├── 🔴 node_modules/             ← 絶対触らない（npm管理の外部ライブラリ）
├── 🔴 dist/                     ← 自動生成。触らない
└── 🔴 src/main.jsx              ← 基本触らない（App.jsxの起動口）
```

---

## ファイルの役割（責務）一覧

| ファイル | 何が書いてあるか |
|---|---|
| `src/constants.js` | タイル種別・モンスターのステータス・プレイヤークラス・スキル・各種上限値など、**ゲームバランスに関する数値は全部ここ** |
| `src/utils/maps.js` | フィールド／ダンジョンのマップ自動生成ロジック |
| `src/utils/spawn.js` | モンスター・宝箱・NPCプレイヤーの出現処理、ダンジョンフロア生成 |
| `src/utils/helpers.js` | 当たり判定・距離計算などの小さな便利関数 |
| `src/utils/sfx.js` | 効果音エンジン（WebAudio） |
| `src/render/tile.js` | タイル（地面）の描画 |
| `src/render/monster.js` | モンスターの見た目の描画（family: slime / goblin / skeleton / ogre / dragon / metal_slime） |
| `src/render/sprite.js` | プレイヤーキャラのピクセルスプライト描画 |
| `src/render/ui.jsx` | HPバーなど、実際に画面に出るUI部品（Reactコンポーネント） |
| `src/render/uiHelpers.js` | クールタイム計算・ボタンのスタイル生成など、UI用の計算だけを行う関数（画面には何も描かない） |
| `src/App.jsx` | 上記をすべて組み合わせて動かす本体。状態管理・戦闘処理・サーバー通信・画面切り替え |
| `server.cjs` | マルチプレイ用のWebSocketサーバー。誰がどこにいるか、モンスターのHPなどを全プレイヤーに配る |

---

## src/App.jsx の中身（大まかな並び）

```
import文
  └─ src/constants.js, src/utils/*, src/render/* から必要なものを読み込む

MMOコンポーネント（画面全体を管理する本体）
  ├─ useRef / useState              画面の状態
  ├─ initGame()                     プレイヤーの初期HP/MP/スキル設定
  ├─ addInventoryItem()             アイテム追加
  ├─ updateMonsters()               敵の移動・攻撃AI
  ├─ updateProjectiles()            矢・魔法弾の移動・命中判定
  ├─ killMonster()                  モンスター撃破時のEXP/GOLD/レベルアップ
  ├─ spawnParticles() / spawnFloatingText()   演出（パーティクル・ダメージ数字）
  ├─ basicAttack()                  通常攻撃
  ├─ castSkill()                    スキル使用（★スキルを追加するならここと constants.js の CLASSES 両方）
  ├─ consumeItem() / equipWeapon()  アイテム使用・装備
  ├─ enterDungeon() / exitDungeon() ダンジョン出入り
  ├─ sendChat()                     チャット送信
  ├─ sendAttackFx() / syncMonsterState()  サーバーへの攻撃演出・ダメージ通知
  └─ render()                       毎フレームの描画呼び出し
```

---

## よく触る場所クイックリファレンス

| やりたいこと | 場所 |
|---|---|
| 新しいモンスターを追加・強さ調整 | `src/constants.js` の `MONSTER_TYPES` |
| 新しいクラス・スキルを追加 | `src/constants.js` の `CLASSES` |
| 通常攻撃のクールタイム調整 | `src/constants.js` の `BASIC_ATTACK_CD_MS` |
| マップの形を変える | `map_editor.html` を開く |
| タイルの見た目（色）を変える | `src/constants.js` の `TILE_TYPES` |
| モンスターの見た目を変える | `src/render/monster.js` |
| プレイヤーの見た目を変える | `src/render/sprite.js` |
| 足音・効果音を変える | `src/utils/sfx.js` の `play()` |
| サーバーのポートを変える | `server.cjs` の `PORT` 変数（先頭） |

⚠️ **注意**：モンスターのステータスやタイルの種類は `src/constants.js`（クライアント側）と `server.cjs`（サーバー側）の**両方**に別々に書かれています。バランスを調整するときはどちらか片方だけ直すと表示と実際の判定がズレるので、**必ず両方**直してください（将来的には1箇所にまとめることをおすすめします）。

---

## bat ファイル一覧

| ファイル名 | 何をするか |
|---|---|
| `run_online.bat` | ゲームを起動（サーバー＋Vite＋Cloudflareトンネル） |
| `stop.bat` | ゲームを停止 |
| `git_push.bat` | Gitにプッシュ（自動コミット） |

---

## マップエディタの使い方

1. `map_editor.html` をブラウザで開く（ダブルクリックでOK）
2. 左のパレットからタイルを選ぶ
3. マップをクリック・ドラッグで塗る
4. 「📋 コードをコピー」ボタンを押す
5. `src/utils/maps.js` の `generateFieldMap()` 関数の中身と置き換える
6. 保存してブラウザをリロード

---

## モンスターを追加する例

`src/constants.js` の `MONSTER_TYPES` にオブジェクトを追加するだけ：

```javascript
{ name: "ゾンビ", color: "#6b7c3a", hp: 80, atk: 15, def: 6,
  exp: 45, gold: 20, icon: "🧟", size: 1.0, family: "zombie" }
```

`family` の値によって見た目が変わります（現在：slime / goblin / skeleton / ogre / dragon / metal_slime）。
新しい `family` を追加したい場合は `src/render/monster.js` に描画コードを追加してください。
また、マルチプレイ時にサーバー側でも同じステータスを参照しているので、`server.cjs` の `MONSTER_BASE` にも同じ内容を追加してください。

---

## Gitの使い方（おさらい）

```
git_push.bat    ← ダブルクリックで自動コミット＆プッシュ

手動でやる場合：
  git add .
  git commit -m "コメント"
  git push
```
