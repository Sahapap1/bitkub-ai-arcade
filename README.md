# Pixel Wave Dungeon — v5.3 (branch `version5`)

Idle Dungeon · 5 Maps × 10 Stages · NFT Hero Collector. Built from `GDD_Game_v5.3.md`, `UI_Design_v5.3.md` and
`Art_Design_v1.4.md`. The v3.0–v4.1 notes below are kept for history; where v5.x changed a rule, the v5.x section wins.

Monorepo (npm workspaces):

| Folder | What |
|---|---|
| `apps/web` | React 19 + Vite + Tailwind 4 + Phaser 3 client. The battle is the home screen; menus open as windows over it. |
| `apps/api` | Express 5 API. Guest login (JWT). Saves to `apps/api/data/players/*.json` (or MySQL via Prisma). |
| `packages/game-rules` | Deterministic rules shared by server and client: stages, combat, rewards, gacha, blacksmith. |
| `packages/shared` | Constants, validation (zod), helpers. |

## Run

```bash
npm install
npm run dev:api     # http://localhost:4100
npm run dev:web     # http://localhost:5180
npm test            # rules tests
npm run balance     # how far sample teams reach
```

Old saves (v1 or main-branch format) are rejected with 401; the client then returns to the title screen. Start a new guest.

## What v5.3 changed (done)

- **Zero-pause stage transitions** (GDD 4.2, Art 6): after the last kill of Stages 1–9 the heroes walk straight on while
  the backdrop scrolls for the whole transition (`WAVE_TRANSITION_TICKS`), then go straight into the next fight. No idle
  frames between stages.
- **Death wait** (GDD 4.1): on a team wipe or a Stage 10 clear the last Death animation plays out first. The server
  closes the Run `DEATH_WAIT_MS` (900 ms ⚙️) after the final blow, then the farm summary shows and Stage 1 starts
  `RUN_RESTART_MS` later. The battle shows `💀 TEAM WIPED` / `🏆 STAGE 10 CLEARED!` at the same moment. No save change.
- **Retro JRPG theme** (UI 1): stone-and-brass 9-slice look for panels, buttons and windows (CSS: carved stone edge,
  brass corner rivets, hard 2 px drop shadow), pixel text with a black drop shadow, `Pixelify Sans` for body text,
  rarity colours from the UI 8.1 palette.
- **Map-themed outer frame** (UI 1.3): a pixel border around the whole game that follows the Run on screen: moss
  (Shadow Forest), crystal (Crystal Cave), sandstone (Lost Desert), frost (Ice Castle), obsidian/magma (Lava Hell), and
  crimson with skull corners in Nightmare.
- **Center Stage Tracker** (UI 2.2) above the battle: map + mode, farm icon, 👥 alive/total and 💀 fallen (red once
  someone dies), and 10 nodes: cleared ✓, the current node blinks with the party walker, ⚔ Stage 8, 💀 Stage 10. The
  top-right STAGE box stays.
- **Hero cards** (UI 2.5): stats and gear icons are gone. Large portrait, Name +Enhance, class icon, rarity + Lv, thick HP
  and SK gauges. A fallen hero turns grey with 💀 and a DEAD stamp. Full stats and gear are still in the tooltip.
- **Menus** (UI 3–6): bigger window header and readable minimum text sizes inside every window (`.menu-body` in
  `index.css`); Heroes and Bag use larger slots and gaps; Bag has category tabs on row 1 and one row of rarity pills on row 2
  (the class filter and sort list from UI 5 were removed at the owner's request; items are newest first); Dungeon shows 3 + 2 large map cards.
- **PixelLab UI art** (UI 8.2, Art 9), made with the PixelLab MCP and stored in `apps/web/src/assets/ui/`:
  - `panel.png` (9-slice stone + brass window/panel, `.pl-panel`) and `plaque.png` (button rail, `.px-btn` / `.btn-3d`),
    cut from the generated kit `kit_source.png`.
  - `frames/<map>.png`: 6 outer frames (5 maps + Nightmare), cropped and centre-cleared from `source/frame_*.png`,
    drawn as a 9-slice overlay (`.map-frame-art`).
  - `icons/*.png`: 37 icons at 32×32 (menus, shop, 5 gear slots, 6 classes, 5 farm focuses, 5 maps, skull, spirit, team
    wiped, boss crown, mini-boss, lock, pending, NFT, gold, gear), used through `UiIcon` / `ClassIcon` and `PixelIcon`.
  - `items/<kind>.png`: 15 item pictures at 64×64 (11 weapon kinds + helm, armor, greaves, boots) via `ItemIcon`. The
    picture is the same for every rarity; rarity only adds an aura (`.aura-<rarity>`: none → green → blue → purple →
    pulsing gold → colour-shifting red).

## What v5.2 changed (done)

- **Team: 6 heroes max.** Slots 4–6 cost 720K / 1.5M / 2.7M Gold (4.92M in all). Old saves with 7–8 slots are capped at 6,
  refunded the v5.0 price of slots 7–8 (2.2M + 3.2M) and heroes 7–8 leave the team. Hero cards are ~180 px wide.
- **Drag out to remove:** drag a team hero out of the team bar (onto the roster or anywhere else in Heroes) or click ✕.
  Drops in the gaps of the team bar do nothing. Full team + double-click → "Team is full — remove a hero first."
- **Minimum 1 Hero Rule:** the team may be emptied while rearranging. With 0 heroes the Heroes window cannot be closed
  (✕ / Esc / outside click), the other menus, Shop and Top Bar Gold are disabled, and a red warning sits above Team Setup.
  Reopening the game with an empty team lands in Heroes. Meanwhile the **last squad keeps fighting** new Runs, so farming
  never stops (`beginRun` falls back to the previous Run's heroes).
- **Dual Sell** in Heroes and Bag: `[Sell for Gold]` (any rarity, after a confirm; Epic+ adds "this NFT is burned") and
  `[Sell on Market]` (red for Epic+, gray otherwise). Value = base × (1 + 0.1 × enhance): heroes 200 / 500 / 1.5K / 5K /
  20K / 50K, items 50 / 120 / 300 / 800 / 2K / 5K (`HERO_GOLD_VALUE`, `ITEM_GOLD_VALUE`). Blocked for heroes in the team or
  the fighting squad, for the last hero of the account, and for worn items (`POST /player/sell-hero`, `/player/sell-item`).
- **Old saves load again:** the API accepted only the current save version, so `migrate` never ran. It now takes v3–v6;
  v3 heroes removed from the catalog (`village_archer` → `hedge_mage`, others dropped) are fixed on load.
- Balance re-checked with 6-hero Nightmare teams: same results as before (no retune needed).

## What v5.1 changed (done)

- **English UI:** every menu, label, tooltip, toast and server error message is in English (map names too:
  Shadow Forest, Crystal Cave, Lost Desert, Ice Castle, Lava Hell).
- **Team assignment:** double-click a hero in the roster → first open slot (full team → "Team is full — click ✕ on a slot
  to remove a hero first."), or drag-and-drop a hero onto a slot: empty slot = add, occupied slot = replace, team member
  onto another = swap. The "Add to Team" button is gone; ✕ still removes.
- **Full-width `[Sell]`** in the hero details: red for Epic+ heroes outside the team, gray with a tooltip otherwise
  ("Only Epic+ heroes can be sold" / "Remove from active team before selling").
- **Bag `[Sell on Market →]`** is always shown; enabled only on unequipped Epic+ items.
- Art Design v1.2 needs no code change (the 4-layer parallax from v1 already matches); separate `_sun` assets and the
  16/24 px item icons are still to be drawn.

## What v5.0 changed (done)

- **5 maps × 10 stages, all open (GDD v5.0 3):** Stage 8 = Mini-Boss, Stage 10 = Map Boss. Normal is equally hard on
  every map. A Run = Stage 1 → 10 of one map; clearing Stage 10 or a wipe ends it, shows the farm summary
  (Gold / EXP / items of that Run) for ~4 s and starts Stage 1 of the same map 1.5 s later — full HP, everyone back,
  team snapshot refreshed. No PLAY button, no AUTO, no countdown.
- **Each map farms one thing:** Map 1 Gold (×4, almost no items) · Map 2 EXP (×4) · Map 3 weapons · Map 4 hat + shirt ·
  Map 5 pants + shoes. Normal drops up to Rare; Nightmare drops Rare base + Epic / Legendary / Mythic and gives ×6 Gold/EXP.
- **Nightmare per map:** opens after that map's Normal Stage 10. Monsters ×40.
- **Dungeon window:** 5 map cards + Normal / 💀 Nightmare switch, farm labels, `🚶 กำลังฟาร์มอยู่ที่นี่`,
  `[▶ เข้าฟาร์มแมพนี้]` switches at once (`POST /runs {mapIndex, nightmare}`), free, always Stage 1. No checkpoints.
- **Speed locked at 1.5x.** Run Buffs, AUTO, speed buttons, Best Wave, checkpoints and the 4 status boxes are gone.
- **Tabs do not pause:** only closing the page does (`pagehide` → keepalive `POST /runs/pause`); as a fallback the server
  pauses after 3 min without a heartbeat (background tabs throttle timers). Reopening resumes on its own — no popup.
- **Items: 5 slots** — ⚔ weapon (class-limited: ATK · CRIT · SPD) · 🪖 hat (HP · CRIT RES) · 🛡 shirt (HP · DEF) ·
  👖 pants (HP · DEF · EVA) · 🥾 shoes (SPD · CRIT). New stats: **EVA** (dodge, grey "Miss", cap 40%) and **CRIT RES**
  (lowers the attacker's crit chance). Old saves: `armor` → shirt, equip grows to 5 slots, old Runs are dropped.
- **NFT = Epic+ only** (heroes and items). Sell buttons and `[ลงขาย Market →]` only for Epic+; Market tabs เติม Gold /
  ตลาดฮีโร่ (Epic+) / ตลาดไอเทม (Epic+) (Phase 3 preview).
- **Team slots: Gold only** — 500K / 900K / 1.4M / 2.2M / 3.2M. **Bag: 100 slots** (≥90 yellow, full red).
- **UI:** taller menu buttons, STAGE x/10 box (map, mode badge, 🎯 farm, MINI-BOSS!/BOSS!, ⏱ 1.5x ล็อค) above the SHOP
  button, hero cards with 5 gear dots and all 8 stats in the tooltip, window header "Stage x/10 ▶ map (mode)",
  summary as a toast inside an open window, fade + map name on a map switch, Dungeon badge when a Nightmare opens.
- **Balance (`npm run balance`):** Starters Lv1 reach Stage 5–6 · Starters Lv20 + Uncommon gear clear Stage 10 ·
  Rare/Epic Lv40 die at Nightmare Stage 4 · Epic+Legendary Lv55 reach the Nightmare boss · Legendary/Mythic Lv60 +8 clear it.

## What v3.0 changed (done)

- **Battle = home screen.** Top Bar has only profile, Gold and Settings. WAVE frame shows Wave, Best, Boss In, map name x/50 and 💀 for Nightmare. Speed x1/x2/x3, AUTO on/off.
- **6 menu windows:** Heroes · Bag · Dungeon · Blacksmith · Shop · Market. The fight keeps running behind a window (dimmed); Esc, ✕ or a click outside closes it.
- **Endless Run:** a wipe shows "ทีมพ่ายแพ้" for 1 s and goes back to Wave 1. AUTO on starts again at once; AUTO off waits for PLAY. Gold, items and EXP are credited each wave. No idle cap, no wave time limit.
- **Run Buffs** every 12 waves: 3 choices, pick or skip, max 8 (replace one when full), Common/Uncommon, lost on wipe. 11 buffs in `packages/game-rules/data/buffs.js`.
- **Changes during a Run** (team, enhance, equip, level-up) count from the next Run and show a ⏳ badge.
- **All heroes are NFTs** (no Free/NFT split). **Gold is the only currency** (no Token, stones, tickets, stamina).
- **Items: weapon + armor only** (no boots). Item enhance costs Gold only. Hero enhance = duplicate + Gold. Success 100/75/50/30%.
- **Summon** with Gold only; 10-pull guarantees Rare+; pity 50 → Epic+.
- **Bag** (new window): 50 slots, tabs and filters, ● new marker, shortcuts to the Blacksmith. Expansion is Phase 3.
- **Dungeon:** Checkpoints at the start of each map (free); starting one ends the current Run after a confirm.
- The Map Boss revives fallen heroes at 25% HP. (Team slots: see v3.1–v3.3 below.)
- **Removed:** Elements, Quests, Leaderboard, Invite/Referral, Lobby.
- **Market** is a Phase 3 preview only (Gold top-up with crypto, hero trading). No payment code exists.

## What v3.1 – v3.3 changed (done)

- **Combat movement (GDD 4.5):** melee units on both sides walk at each other and clash mid-screen; ranged units shoot from
  where they stand and walk forward only when the nearest enemy leaves their range (Archer 230 · Mage 180 · Healer 150 px,
  bats on the monster side are ranged). They never pass their own melee line. Positions are part of the deterministic
  engine (`engine/combat.js`), so server and browser agree; the scene plays back each unit's track.
- **Ground at ~60 %** of the battle height with grass, stones, a worn path and a shadow under every unit (GDD 8.6).
- **Team slots 3 → 8** bought at Blacksmith > ขยายช่องทีม: Best Wave + Gold — 150K / 300K / 650K / 1.3M / 2.7M (W50 / 100 / 150 / 250 / 500).
- **Gear moved to Heroes** (เปลี่ยน Gear: ✕ to unequip, "ใช้ได้เท่านั้น", compare, move confirm, auto-equip whole team).
- **Layout (UI 2, v3.3):** outer frame whose material follows the map (only the outer frame); left panel = menu 2×3 + buffs 2×4;
  Run status bar (🪙 / ⚔ / 🛡 this Run with `+N`, 👥 alive / size, 💀 BOSS IN); WAVE strip; speed + AUTO in the battle's top-right;
  big hero cards at the bottom with HP, skill, ATK/DEF/SPD/CRIT (green when a buff raises them) and gear; locked slot card with Wave + price.
- **Loot toasts removed** — only Epic+ items get a big toast. Buff icons (up to 3) above our heroes' HP bars.
- **Checkpoint picker (UI 2.12):** map cards with picture, start wave, status and reward multiplier; opened from the PLAY screen
  ("🗺 เลือก Checkpoint" next to "▶ PLAY (Wave 1)") or Dungeon > เริ่มที่นี่.

## What v4.0 – v4.1 + Art Design v1 changed (done)

- **No offline play (GDD 9):** the browser sends a heartbeat (`GET /player`) every 2 s; a hidden tab calls `POST /runs/pause`
  and a lost heartbeat (> 5 s) pauses the Run on the server. Nothing is simulated or earned while paused. Back on the tab,
  "⏸ เกมหยุดชั่วคราว" + [▶ เล่นต่อ] (`POST /runs/resume`) continues from the same wave. The offline summary is gone.
- **Death is final for the Run:** no Map Boss revive. Map Boss still heals the living +35%. The only ways back: the revive buff
  and **Resurrection** of Legendary (1×, 25% HP) / Mythic (2×, 40% HP) Healers — 1.5 s cast on the latest fallen ally.
- **AUTO:** restarts Wave 1 two seconds after a wipe (countdown on the defeat box) and picks Run Buffs by the Balance rule
  (fewest category → Uncommon → attack > defense > recovery > speed > reward; when 8 are held, replaces a Common of the most
  repeated category). A toast says "AUTO เลือก: …". AUTO off: the 2-card picker as before.
- **Numbers:** 2 buff choices; ranges Archer 207 · Mage 162 · Healer 150; summon rates 55 / 25 / 12 / 6 / 1.7 / 0.3 %.
- **Battle scene 640 × 240 (8:3), feet at y 150:** 4 parallax layers per map (`assets/backdrops/layers`, source in
  `art/backdrops-parallax`) at rates .05 / .25 / .55 / 1.0. Between waves the team only walks forward: the world scrolls
  `advance + 160 px` and the next pack slides in with the ground from the right.
- **Layout (UI 2.1):** Top Bar; left = 5 big menu buttons + buff panel 2×4 (dashed empty slots, hover tooltip with category,
  🎁 when a choice waits); centre = 4 status boxes with big centred numbers, the battle, hero cards; right = WAVE box (48 px),
  BEST / map / BOSS IN, speed + AUTO, and the big SHOP button. Darker menu colours, hover / pressed states on every button.
  No decorative frame. Desktop only (phones get a notice). Heroes window: bigger team slots with ✕ to remove.

## New players, free coupons and coin summon (save v7)

- **Start:** a new Guest owns **no heroes and no team**. The game opens the **Shop** by itself; 3 **free coupons** are waiting.
  Heroes → Team must be set by the player after the first summon (empty-team rule of v5.2).
- **Coupons:** `player.coupons` (3 × Common, each `usedAt` once). `POST /summon/coupon { requestId }`: the server picks a
  **Common** hero, takes one unused coupon and remembers the `requestId`, so a double click, retry or reload cannot spend a
  second coupon (the same id returns the same hero). Counts come only from the server; the Shop shows "N / 3 left".
- **Old saves** (v6) keep their heroes and get no coupons.
- **Gold summon is OFF** (`GOLD_SUMMON_ENABLED = false` in `packages/shared/constants`; `POST /summon` answers 403). Summons
  are free coupons or coins only for now.
- **Coin summon:** test price **0.0001 per summon on each chain** (`COIN_PRICE_KUB`, `COIN_PRICE_SOL`, set separately, never
  shared). The Shop shows chain, coin, price, balance, asks to confirm, re-checks wallet / network / balance, sends one
  transfer to `COIN_TREASURY_KUB`, then waits for the **server** to verify it on the chain.
  `POST /summon/coin { chain, count, txHash }` checks: tx succeeded · sent **from the wallet linked to this account** · **to the
  treasury** · value ≥ price × count · right chain id · `COIN_CONFIRMATIONS` blocks · the hash was never used (claimed once in
  `apps/api/data/paid-tx.json`, plus a per-player result so the same payment replays the same hero). Nothing before the grant
  changes the account. A payment sent but not yet credited is saved in the browser and finished on the next Shop visit.

### Coin summon: what is missing (not done on purpose)

1. **`COIN_TREASURY_KUB`** — a receiving address you own. Without it the Shop says "opens soon" and charges nothing.
2. **No payment contract exists** (`contracts/` is empty) and none was invented. A plain transfer cannot be verified for
   **smart-account wallets (KUB Wallet)**: the bundler, not the player, is `tx.from`. The Shop blocks KUB Wallet from paying
   until a small payment contract that emits an event (`Paid(player, amount)`, evmVersion istanbul) is deployed and verified
   on KubScan, and the server reads that event instead. MetaMask / OKX / Rabby / Privy wallets work with plain transfers.
3. **Solana payments** are not built (needs a Phantom transfer + `getTransaction` verification). The tab shows the price and
   says "not available yet".
4. **Database store:** the one-time claim ledger exists for the file store only. With `DATABASE_URL` set, coin summon stays closed
   until a `PaidTx` table (unique `chain:hash`) is added to the Prisma schema.
5. **Real prices** (0.0001 is a test value) and a hero **randomness** source on-chain (VRF / commit-reveal, see the Builder Hub
   "entropy" kit) if rolls must be provable. Today the server rolls with its own RNG.
6. Final transfer to a real wallet was only exercised against a fake chain; do one real KUB test with a tiny amount first.

## Wallets: KUB + Solana (in the game)

- **Where:** Top Bar, left of Gold: `Connect Wallet`, then one compact line per chain (`KUB 0x1234...ABCD`, `SOL 7xK9...pQ2m`).
  Click a line to open the **WALLETS** window. Also reachable from Profile and the title screen.
- **KUB Chain:** KUB Wallet through its in-app browser (EIP-6963 `com.kubwallet`) or WalletConnect (needs
  `VITE_WALLETCONNECT_PROJECT_ID`), plus any other EIP-6963 browser wallet (MetaMask, needed for testnet).
  Detects the wrong network and offers a switch. Balance comes from the public KUB RPC.
  Follows the official KUB Wallet docs (copy in `../docs/kub-wallet`): live EIP-6963 discovery (late announcements too),
  one-tap connect from the Top Bar when KUB Wallet is the only provider (its in-app browser), KUB Wallet first in the
  WalletConnect QR window, a fresh pairing after a stale/expired session, `rpc.bitkubchain.io` + `rpc.kubchain.io`
  fallback, and a hint to revoke the app in KUB Wallet (Profile → App Authorization) after disconnecting.
- **Other options (Builder Hub "Multi-wallet Connect" + "Privy on KUB" kits):** OKX Wallet, Rabby, MetaMask (connect when
  found, install link when not), any other EIP-6963 wallet (impostor names shown as "Browser wallet"), WalletConnect QR
  for other phone wallets (`VITE_WALLETCONNECT_PROJECT_ID`), and Google / Email through a Privy embedded wallet
  (`VITE_PRIVY_APP_ID`; the Privy bundle loads only when picked, and a Privy failure never breaks the game).
- **Solana:** Phantom extension. Balance comes from the cluster in `VITE_SOLANA_CLUSTER` (Phantom does not tell a
  page which cluster it is on, so the window says which one the game reads).
- **Account recovery:** on the title screen, “Sign in with this wallet” signs a one-time, free message. The server
  finds and returns only the existing account attached to that address; it never moves data between accounts. First,
  play as Guest and attach a wallet to that signed-in account from the Wallet window. `POST /wallet/attach/challenge`
  and `POST /wallet/attach` verify that account-specific message (KUB: EOA recovery or ERC-1271 on chain 96; Solana:
  ed25519). A wallet already attached to another account is refused (409). There is no unlink or replace flow; old
  saved wallet attachments remain valid for sign-in.
- **Code:** `packages/shared/chains` (networks, explorer URLs, account messages) · `apps/api/src/modules/wallet` ·
  `apps/web/src/services/wallet/{kub,sol}.js` (adapters) · `apps/web/src/state/WalletContext.jsx` (state, account
  `requireWallet`, `sendKub` legacy tx tracking) · `apps/web/src/features/wallet` (window + Top Bar chip).

## PROTOTYPE placeholders (v3.0 leaves these open)

## PROTOTYPE placeholders (⚙️ numbers to tune)

| Topic | What the code does now | Where |
|---|---|---|
| Heartbeat | Every 2 s; pause after 3 min without one, or at once on `pagehide`. | `shared/constants` (`HEARTBEAT_*`) |
| Stage difficulty | Normal = 2.4 + 0.5 per stage; Nightmare ×40; Mini-Boss HP ×2.5, Boss ×5. | `shared/constants` (`STAGE_*`, `NIGHTMARE_MULTIPLIER`) |
| Farm by map | Gold/EXP weights and drop chances per map. | `systems/rewards.js` (`FARM`, `RARITY_WEIGHTS`) |
| Item stats | Per slot, scaled by rarity and +N. | `data/items.js` `itemStats` |
| Bag full | New items turn into Gold (`ITEM_GOLD_VALUE`). | `systems/player.js` `creditLoot` |
| Level-up during a Run | Applies from the next Run (like other changes). | `systems/player.js` |
| Stage stall | No time limit; after 60 s both sides enrage +25% every 10 s. | `engine/combat.js` |
| Guest + NFT heroes | Guests get 3 starter heroes (not NFTs). | `systems/player.js` |
| Prices | Summon 1,000 / 9,000 Gold; hero enhance 1,000×(plus+1); item enhance 500×(plus+1). | `shared/constants` |

## Hero Market (Epic+ heroes, Gold)

Players sell Epic, Legendary and Mythic heroes to each other for Gold. There is no smart contract: the server holds everything.

- **List** (`POST /market/list {heroUid, price}`): only Epic+, not in the team or Run, never the last hero; price is a whole number from 100 to 100,000,000; at most 10 active listings. The hero leaves the seller's roster and sits in the listing (escrow). Its gear stays in the Bag.
- **Buy** (`POST /market/buy {listingId}`): the server reads the price from the listing, checks Gold, then claims the listing atomically in the store (one buyer wins; the other gets 409), takes the full price and gives the hero (level and + kept, new uid, no gear).
- **Seller paid**: price minus a 5% fee (burned), credited right after the sale; if that step fails it is retried on the seller's next `GET /market/mine`. Each sale pays once.
- **Cancel** (`POST /market/cancel`): only the seller, only while active; the hero comes back.
- `GET /market?rarity=&sort=price|new` browses; `GET /market/mine` shows my listings and history. The client never sends a price for a purchase, only the listing id.
- Storage: file store keeps `apps/api/data/market.json`; the DB store uses the `MarketListing` table (run `npx prisma db push` once to create it).
- Limits: hero is removed and the listing inserted in two steps (not one DB transaction), so a crash between them could leave a hero both listed and owned; KUB payments are described below (direct wallet transfer, no contract), Solana is not built.

### Selling for KUB (crypto)

A listing can be priced in KUB instead of Gold. No smart contract is involved: the buyer sends a plain KUB transfer to the **seller's own linked wallet**, and the server hands over the hero only after it has checked that transfer on the chain.

1. **List** with `{heroUid, currency: 'kub', priceKub: '0.5'}`: the seller needs a linked KUB wallet (its address is fixed on the listing); the price is exact decimal text from 0.0001 to 1,000,000 KUB.
2. **Reserve** (`POST /market/reserve`): holds the hero for the buyer for 15 minutes and returns the seller address and exact amount in wei. Nobody else can pay for it meanwhile; the seller cannot cancel during the hold. `POST /market/release` gives the hold back.
3. The buyer pays from the wallet linked to their account (MetaMask, OKX, Rabby; not KUB Wallet, see below).
4. **Pay** (`POST /market/pay {listingId, txHash}`): the server verifies the transaction: succeeded, right network, `from` = the buyer's linked wallet, `to` = the seller's wallet on the listing, value ≥ price, enough confirmations. The hash is claimed in the shared ledger for **that listing only** (it cannot buy a second hero or a coin summon), then the hero moves to the buyer. Sending the same hash again is a harmless replay.
- No market fee on KUB sales (a fee would need a contract or a second transfer). Solana is not supported.
- **Limits:** KUB Wallet (smart account) payments are refused because a bundler sends them and `from`/`to` are not the player's. If a hold expires and another buyer takes the hero before the first buyer's payment is confirmed, that payment is recorded but gets no hero: the buyer must contact support with the transaction hash (refunds are manual, the seller received the KUB). The 15-minute hold makes this rare.
