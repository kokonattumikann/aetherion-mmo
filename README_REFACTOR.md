# Eternal Quest リファクタリング移行ガイド

## 変更の概要

元の `App.jsx`（2,814行・1ファイル）を以下の構造に分割しました。

```
src/
  constants.js          ← タイル定数・色・通行判定
  data/
    classes.js          ← クラス定義（戦士・魔法使いなど）
    monsters.js         ← モンスタータイプ定義
    items.js            ← アイテム・武器定義
  utils/
    helpers.js          ← 汎用関数（randInt, distなど）
    maps.js             ← マップ生成
    spawn.js            ← モンスター・宝箱・NPCのスポーン
    sfx.js              ← サウンドエンジン
  render/
    sprite.js           ← プレイヤースプライト描画
    monsters.js         ← モンスター描画（複数バージョンを1つに統一）
    ui.js               ← UIコンポーネント・スタイル
  App.jsx               ← ゲームロジック・メインループのみ
server.cjs              ← 読みやすく整形（ロジック変更なし）
```

---

## 適用手順

### 1. バックアップ

```bash
cp src/App.jsx src/App.jsx.bak
cp server.cjs server.cjs.bak
```

### 2. ファイルをコピー

配布されたファイルをそのままプロジェクトに上書きコピーしてください。

```
aetherion-mmo/
├── src/
│   ├── constants.js        ← 新規
│   ├── data/               ← 新規フォルダ
│   │   ├── classes.js
│   │   ├── monsters.js
│   │   └── items.js
│   ├── utils/              ← 新規フォルダ
│   │   ├── helpers.js
│   │   ├── maps.js
│   │   ├── spawn.js
│   │   └── sfx.js
│   ├── render/             ← 新規フォルダ
│   │   ├── sprite.js
│   │   ├── monsters.js
│   │   └── ui.js
│   └── App.jsx             ← 上書き
└── server.cjs              ← 上書き
```

### 3. 動作確認

```bash
npm run dev
```

エラーが出た場合は `.bak` ファイルで元に戻せます。

---

## 主な整理内容

### App.jsx
- 重複していたモンスター描画関数を削除
  - `drawMonsterSpriteV2`, `V3`, `drawVisibleMonsterBody`, `drawEnemyBodyAndHpFix15` → `drawMonster` 1つに統一
- `// FIX27_` `// FIX28_` などの古い修正コメントをすべて削除
- 各機能をimportに置き換え（コード量: 約2,814行 → 約600行）

### server.cjs
- 1行に圧縮されていたコードを読みやすく整形
- ロジックは変更なし（動作は同じ）

---

## 今後の機能追加のガイド

| 追加したいもの | 編集するファイル |
|---|---|
| 新しいクラス | `src/data/classes.js` |
| 新しいモンスター | `src/data/monsters.js` |
| 新しいアイテム・武器 | `src/data/items.js` |
| マップの変更 | `src/utils/maps.js` |
| スプライト変更 | `src/render/sprite.js` |
| UIの変更 | `src/render/ui.js` |
| サウンド追加 | `src/utils/sfx.js` |
| ゲームロジック変更 | `src/App.jsx` |
| サーバーロジック変更 | `server.cjs` |
