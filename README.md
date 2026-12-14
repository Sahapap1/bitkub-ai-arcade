# Pixel Wave Dungeon — v3.0 (branch `v.3_version`)

Idle Dungeon · Endless Wave · NFT Hero Collector. Built from `GDD_Game_v3.0.md` and `UI_Design_v3.0.md`.
Where v3.0 says nothing, the earlier Endless Wave design (first commit, v1) is kept.

Monorepo (npm workspaces):

| Folder | What |
|---|---|
| `apps/web` | React 19 + Vite + Tailwind 4 + Phaser 3 client. The battle is the home screen; menus open as windows over it. |
| `apps/api` | Express 5 API. Guest login (JWT). Saves to `apps/api/data/players/*.json` (or MySQL via Prisma). |
| `packages/game-rules` | Deterministic rules shared by server and client: waves, combat, buffs, rewards, gacha, blacksmith. |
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

## What v3.0 changed (done)

- **Battle = home screen.** Top Bar has only profile, Gold and Settings. WAVE frame shows Wave, Best, Boss In, map name x/50 and 💀 for Nightmare. Speed x1/x2/x3, AUTO on/off.
- **Left menu, 6 windows:** Heroes · Bag · Dungeon · Blacksmith · Shop · Market. The fight keeps running behind a window (dimmed); Esc, ✕ or a click outside closes it.
- **Endless Run:** a wipe shows "ทีมพ่ายแพ้" for 1 s and goes back to Wave 1. AUTO on starts again at once; AUTO off waits for PLAY. Gold, items and EXP are credited each wave. No idle cap, no wave time limit.
- **Run Buffs** every 12 waves: 3 choices, pick or skip, max 8 (replace one when full), Common/Uncommon, lost on wipe. 11 buffs in `packages/game-rules/data/buffs.js`.
- **Changes during a Run** (team, enhance, equip, level-up) count from the next Run and show a ⏳ badge.
- **All heroes are NFTs** (no Free/NFT split). **Gold is the only currency** (no Token, stones, tickets, stamina).
- **Items: weapon + armor only** (no boots). Item enhance costs Gold only. Hero enhance = duplicate + Gold. Success 100/75/50/30%.
- **Summon** with Gold only; 10-pull guarantees Rare+; pity 50 → Epic+.
- **Bag** (new window): 50 slots, tabs and filters, ● new marker, shortcuts to the Blacksmith. Expansion is Phase 3.
- **Dungeon:** Checkpoints at the start of each map (free); starting one ends the current Run after a confirm.
- **Team slots** unlock by Best Wave (3 → 12). The Map Boss revives fallen heroes at 25% HP.
- **Removed:** Elements, Quests, Leaderboard, Invite/Referral, Lobby.
- **Market** is a Phase 3 preview only (Gold top-up with crypto, hero trading). No payment code exists.

## PROTOTYPE placeholders (v3.0 leaves these open)

| Topic | What the code does now | Where |
|---|---|---|
| AUTO while offline | Restarts at once only if the player was seen within 30 s of the wipe; after an offline wipe the team waits and AUTO starts Wave 1 when the player comes back. | `systems/player.js` (`ONLINE_WINDOW_MS`) |
| Bag full | New items turn into Gold (`ITEM_GOLD_VALUE`). | `systems/player.js` `creditLoot` |
| Buff rates / stacking | Uncommon 30%; the same buff cannot be held twice. | `shared/constants` `BUFF_UNCOMMON_CHANCE`, `systems/buffs.js` |
| Level-up during a Run | Applies from the next Run (like other changes). | `systems/player.js` |
| Endless stall | No time limit; after 60 s monsters enrage +25% every 10 s, hard stop after 2000 s. | `engine/combat.js` |
| Guest + all-NFT heroes | Guests get 3 starter heroes. (GDD 12.2 is still open.) | `systems/player.js` |
| Balance | Starters Lv1 die ~W22–24 (target W30–50); Epic+ mid team ~W200. | `npm run balance` |
| Prices | Summon 1,000 / 9,000 Gold; hero enhance 1,000×(plus+1); item enhance 500×(plus+1). | `shared/constants` |
