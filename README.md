# Pixel Wave Dungeon — v4.1 (branch `v.3_version`)

Endless Wave · NFT Hero Collector. Built from `GDD_Game_v4.1.md`, `UI_Design_v4.1.md` and `Art_Design_v1.md`
(v3.0 base + v3.1–v4.1 changes). Where the docs say nothing, the earlier Endless Wave design (first commit, v1) is kept.

Monorepo (npm workspaces):

| Folder | What |
|---|---|
| `apps/web` | Next.js 16 (App Router) + React 19 + Tailwind 4 + Phaser 3 client. The game is client-only (`src/app/page.jsx` loads it with `ssr: false`). The battle is the home screen; menus open as windows over it. |
| `apps/api` | Express 5 API. Guest login (JWT). Saves to `apps/api/data/players/*.json` (or MySQL via Prisma). |
| `packages/game-rules` | Deterministic rules shared by server and client: waves, combat, buffs, rewards, gacha, blacksmith. |
| `packages/shared` | Constants, validation (zod), helpers. |

## Run

```bash
npm install
npm run dev:api     # http://localhost:4100
npm run dev:web     # http://localhost:5180 (next dev)
npm run build:web   # next build
npm test            # rules tests
npm run balance     # how far sample teams reach
```

Old saves (v1 or main-branch format) are rejected with 401; the client then returns to the title screen. Start a new guest.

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

## PROTOTYPE placeholders (v3.0 leaves these open)

| Topic | What the code does now | Where |
|---|---|---|
| Heartbeat | Every 2 s; pause after 5 s without one. | `shared/constants` (`HEARTBEAT_*`) |
| Bag full | New items turn into Gold (`ITEM_GOLD_VALUE`). | `systems/player.js` `creditLoot` |
| Buff rates / stacking | Uncommon 30%; the same buff cannot be held twice. | `shared/constants` `BUFF_UNCOMMON_CHANCE`, `systems/buffs.js` |
| Level-up during a Run | Applies from the next Run (like other changes). | `systems/player.js` |
| Endless stall | No time limit; after 60 s monsters enrage +25% every 10 s, hard stop after 2000 s. | `engine/combat.js` |
| Guest + all-NFT heroes | Guests get 3 starter heroes. (GDD 12.2 is still open.) | `systems/player.js` |
| Balance | v4.1 rules: Starters Lv1 die ~W42–46 (target W30–50), Lv20 ~W74–83, Rare+Epic ~W85–91, Epic+ mid ~W210–223, Legendary+ ~W700. A 3-hero run earns ~3.5K–11K Gold, so slot 4 (150K) takes many runs. | `npm run balance` |
| Walk speed / ranges | 3 px per tick; ranges above. | `engine/combat.js` (`WALK_PX`, `RANGE`) |
| Prices | Summon 1,000 / 9,000 Gold; hero enhance 1,000×(plus+1); item enhance 500×(plus+1). | `shared/constants` |
