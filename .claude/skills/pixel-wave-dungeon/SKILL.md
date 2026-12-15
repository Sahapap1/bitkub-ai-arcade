---
name: pixel-wave-dungeon
description: How to run, change and ship Pixel Wave Dungeon (this repo). Read it before implementing a new GDD / UI / Art Design version, changing game rules, balance, saves or the battle screen, or picking up work someone else left.
---

# Pixel Wave Dungeon — work guide

> **For people and AI.** Read this file first, then `README.md` (what each version changed).
> สรุปภาษาไทย: เกม idle dungeon แบบ pixel · rules อยู่ใน `packages/game-rules` (ใช้ร่วมกันทั้ง server และ browser) ·
> ทุกครั้งที่ได้ GDD / UI / Art Design เวอร์ชันใหม่ ให้ทำตาม "Workflow: new design version" ด้านล่าง ·
> อัปเดตไฟล์นี้ (หัวข้อ Current state / History / Open items) ทุกครั้งที่ทำงานเสร็จ

## Current state (update this when you finish work)

| | |
|---|---|
| Design docs implemented | `GDD_Game_v5.3.md` · `UI_Design_v5.3.md` · `Art_Design_v1.4.md` |
| Branch with the latest work | `main` (merged from `version5` at `7cf5aa9`, then updated with KUB wallet, coupons and paid summons) |
| Save version | `SAVE_VERSION = 7` (accepts v3–v7, migrates on load) · v7 = free coupons + paid-summon ledger |
| Nightmare | Disabled until assets exist (`NIGHTMARE_ENABLED = false`) |
| Where the design docs live | Not in the repo. The owner keeps them outside it (e.g. `~/Desktop/ai_arcane/GDD_Game_vX.md`, `UI_Design_vX.md`, `Art_Design_vX.md`) and attaches them to the request |

## What the game is (v5.3)

- Web, desktop only. The battle (Phaser) is the home screen; menus open as windows over it.
- **5 maps × 10 stages**, all open. Stage 8 = Mini-Boss, Stage 10 = Map Boss. A Run = Stage 1 → 10 of one map. Stage 10
  cleared or a team wipe → the last Death animation plays (`DEATH_WAIT_MS`) → farm summary banner (~4 s) → Stage 1
  again on the same map. Stages flow into each other with no idle pause. Map switch from Dungeon: instant,
  free, Stage 1.
- Each map farms one thing: Gold · EXP · Weapons · Hat+Shirt · Pants+Shoes. Normal drops ≤ Rare. Nightmare (per map,
  after its Normal Stage 10) drops Rare–Mythic.
- Speed locked at 1.5x. No buffs, no AUTO, no checkpoints. Switching tabs does not pause; closing the page does.
- Team 3 → 6 slots (Gold only). 5 item slots (weapon/hat/shirt/pants/shoes). 8 stats incl. CRIT RES and EVA.
- Only Epic+ heroes/items are NFTs (Sell on Market). Anything can be sold for Gold (not the last hero, not worn items).
- All UI text is English. Look: Retro JRPG (stone + brass panels, map-themed outer frame, Stage Tracker above the battle).

## Repo map

| Path | What lives there |
|---|---|
| `packages/shared/constants/index.js` | **Every tunable number** (⚙️ in the GDD): stage scaling, regen, slot prices, sell values, speeds, heartbeat, bag size |
| `packages/shared/validation/index.js` | zod schemas for API bodies |
| `packages/game-rules/data/` | `heroes.js` (catalog, classes, skills) · `items.js` (slots, item stats) · `maps.js` (5 maps, farm focus, monsters) |
| `packages/game-rules/engine/combat.js` | Deterministic stage battle (`simulateWave`): movement, ranges, skills, EVA/CRIT RES, Resurrection |
| `packages/game-rules/engine/run.js` | A Run: stages 1–10, timing segments (pause = speed 0), loot crediting |
| `packages/game-rules/systems/player.js` | Player document: `syncPlayer` (catch-up, Run loop, pause), team, sell, map switch, **save migration**, `playerView` |
| `packages/game-rules/systems/` | `waves.js` (stage info, monsters) · `rewards.js` (farm drops) · `stats.js` · `blacksmith.js` · `gacha.js` · `progression.js` |
| `packages/game-rules/test/` | `game.test.js` (rules) · `balance.js` (how far reference teams get) |
| `apps/api/src` | Express. `modules/*/routes.js` call game-rules through `reply()` (sync player → action → `playerView`). `store/` = file store (`apps/api/data/players/*.json`) or Prisma |
| `apps/web/src/game/scenes/WaveRunScene.js` | Phaser scene: replays each stage with the same engine + seed, banners, floating numbers, emits `hud` / `loot` / `runEnd` |
| `apps/web/src/game/backgrounds/backdrop.js` | 4-layer parallax (`assets/backdrops/layers`, source in `art/backdrops-parallax`) |
| `apps/web/src/features/game/` | `GameScreen.jsx` (layout, heartbeat, summary, menu lock) · `Hud.jsx` (Top bar, Stage box, hero cards, left panel) |
| `apps/web/src/features/*` | One window per menu: heroes (+ `GearPanel`), bag, dungeon, blacksmith, market, shop |
| `apps/web/src/components/ui.jsx` | Buttons, `Window`, `Confirm`, `MENUS` (menu colours), `ClassIcon`; `UiIcon.jsx` = PixelLab icons |
| `apps/web/src/index.css` | JRPG theme: `.px-panel`, `.px-btn`, `.btn-3d`, `.map-frame[data-theme]`, `.menu-body` text minimums, tracker |

## Architecture rules (do not break)

1. **Server-authoritative, deterministic.** The server simulates the Run lazily on every request (`syncPlayer`). The browser
   re-simulates the current stage with the same `seed` to animate it. Any change to combat/rewards must stay pure and
   deterministic (use `createRng(hashSeed(...))`, never `Math.random`) or the screen and the account disagree.
2. **Rules only in `packages/game-rules`**; numbers only in `packages/shared/constants`. The web app imports both.
3. **Team stats are locked at Run start.** Team / gear / enhance changes show ⏳ and apply on the next Stage 1 or map switch.
4. **Every save change needs a migration.** Bump `SAVE_VERSION` in `systems/player.js`, add a step to `migrate()`, keep
   `MIN_SAVE_VERSION` (API rejects older saves in `apps/api/src/store/index.js`), and add a test with an old-shaped player.
5. **Errors shown to players** come from `fail(code, message)` in game-rules and are English.

## Workflow: new design version (GDD / UI / Art)

1. Branch: `git checkout main && git pull --ff-only && git checkout -b <name>` (past names: `v.3_version`, `version4`).
2. Read the three docs and diff them against the previous version (the "Decision Summary" tables list the changes).
   List what is new, removed and ambiguous. Ask the owner only about real decisions (e.g. what happens to old saves,
   formulas the doc leaves open); pick sensible defaults for the rest and mention them.
3. Rules first: constants → data → engine/systems → `migrate()` → tests (`npm test`).
4. Balance: `npm run balance` and compare with the GDD "Difficulty Balance Targets"; tune `STAGE_BASE`,
   `STAGE_GROWTH`, `NIGHTMARE_MULTIPLIER` (current 2.4 / 0.5 / 40). Write the result in README.
5. API routes + `apps/web/src/services/api.js`, then UI windows.
6. `npm run build:web`, then play it in a browser at 1600×900 (see "Run and check").
7. Update `README.md` ("What vX changed") **and this file** (Current state, History, Open items).
8. Commit per version, push the branch; merge into `main` only when the owner asks
   (`git checkout main && git pull --ff-only && git merge --no-ff <branch>`, run tests + build, push).

## Run and check

```bash
npm install
npm run dev:api     # http://localhost:4100 (node --watch restarts on change)
npm run dev:web     # http://localhost:5180
npm test
npm run balance
```

- New guest: title screen → Play as Guest. A guest token is stored in the browser's localStorage.
- Quick API calls from the page console: read the token from `localStorage`, then
  `fetch('http://localhost:4100/player', { headers: { authorization: 'Bearer <token>' } })`.
- Native drag-and-drop cannot be driven by automated mouse drags; test it by dispatching `DragEvent`s with a
  `DataTransfer` from JavaScript.
- Dry-run migrations on every local save without writing them:
  `cd apps/api && node -e "import('@pwd/game-rules').then(g=>{/* read data/players/*.json, g.syncPlayer(p, Date.now()) */})"`.

## Gotchas learned the hard way

- If the API crashes while loading (e.g. merge conflict markers), `node --watch` waits forever: restart `npm run dev:api`.
- Before v5.2 the API rejected any save whose version was not exactly current, so `migrate()` never ran. Keep the
  `MIN_SAVE_VERSION..SAVE_VERSION` range check.
- Heroes removed from the catalog break old saves (`Unknown hero`). Map them in `RENAMED_HEROES` (player.js).
- The player object is replaced on every 2 s heartbeat: React effects that start timers must key on a stable id
  (see the farm summary in `GameScreen.jsx`), or the timer is cancelled forever.
- A disabled `<button>` shows no tooltip: put the `title` on a wrapping `<span>`.
- The owner's machine has a hook that blocks shell commands containing certain secret-looking words; avoid them in commands.
- Never commit `.env`, `apps/api/data/` or `.claude/launch.json`.
- Vite HMR does not always pick up edits here: reload the page before judging a UI change.

## History

| Version | Branch / commit | Main changes |
|---|---|---|
| v3.0–v3.3 | `v.3_version` | Endless Wave, buffs, checkpoints, battle = home screen |
| v4.0–v4.1 + Art v1 | `8f7bf49`, merged `10a50eb` | No offline play, Resurrection, AUTO buffs, 640×240 parallax |
| (friend) | `19f4c07`, `1e893d4` | New hero/monster art, hero renames, back to React + Vite |
| v5.0 + Art v1.1 | `93cc24c` (`version4`) | 5 maps × 10 stages loop, farm by map, Nightmare per map, 5 item slots, EVA/CRIT RES, NFT = Epic+ |
| v5.1 + Art v1.2 | `ae8128c` | English UI, double-click / drag-and-drop team, full-width Sell |
| v5.2 + Art v1.3 | `5e20732`, merged `fdf56f4` | 6-slot team, drag-out, empty-team lock (last squad keeps fighting), Sell for Gold, old saves load again |
| v5.3 + Art v1.4 | `version5`, merged `7cf5aa9` | Zero-pause transitions, death wait before reset, JRPG theme, map frames, Stage Tracker, simpler hero cards, Bag filters, 3+2 Dungeon |

## Open items (not done yet)

- **Coin summon** (README "Coin summon: what is missing"): treasury address, payment contract for KUB Wallet (smart account),
  Solana payments, Prisma claim table, real prices. New players start with 0 heroes + 3 Common coupons; Gold summon is off.

- **Nightmare is switched off** (`NIGHTMARE_ENABLED = false` in shared constants) until its assets exist: Dungeon hides the
  mode switch, the server refuses Nightmare Runs, and saves farming Nightmare go back to Normal. Set it to `true` to restore.

- Art: separate sun/moon (`<area>_sun.png`); item toasts in the battle still use emoji text, and 16/24 px item icons per slot/rarity remain outstanding.
- PixelLab UI pack is in `apps/web/src/assets/ui` (panel/plaque 9-slices, 6 frames, 37 icons). Item art is in `assets/ui/items` (rarity = CSS aura). Still missing: gauge art, rarity-tinted card frames (cards keep the CSS `.px-panel` so the rarity edge colour works).
  PixelLab works through the MCP in this project (`claude mcp add pixellab …`, local scope); `get_balance` shows $0 but
  generations are charged to the subscription. A UI kit costs 10 generations, 64 icons at 32 px cost 10.
- Menu text is lifted by CSS (`.menu-body`), not rewritten per window; at 1600 px wide the Bag/Heroes filter rows are tight.
- Market, top-up, wallet, Bag expansion: Phase 3 preview only (no payments exist in code).
- GDD open decisions: starter heroes, guest vs wallet login, crypto currency, mid-run level-ups, final Nightmare curve.
- Market badge ("listed item sold") has no data source until the Market exists.
