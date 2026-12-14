# Pixel Wave Dungeon

Idle pixel auto-battler. Endless waves, hero collecting, gacha and a blacksmith. The design comes from
`../card-battler-game-design.md` (GDD v1.0) and `../UI_Lobby_.md` (UI v1.5).

**Stack:** React + Vite + Tailwind · Phaser 3 · Node + Express · Zod · MySQL + Prisma (optional) · npm workspaces · JavaScript (ES Modules)

## Run it

```bash
npm install
cp .env.example .env      # optional
npm run dev:api           # http://localhost:4100
npm run dev:web           # http://localhost:5180
npm test                  # game-rules tests
npm run balance           # simulate runs against the GDD 5.6 targets
```

By default, player data is stored as JSON files in `apps/api/data/`.
To use MySQL instead:

1. Set `DATABASE_URL="mysql://USER:PASS@localhost:3306/pixel_wave_dungeon"` in `.env`.
2. Run `npm run db:generate`.
3. Run `npm run db:push`.

## Structure

```
apps/web        React UI (Lobby, Heroes, Dungeon, Blacksmith, Shop, Market) + Phaser
  src/game      pixelArt.js (procedural sprites), backdrop.js (parallax for 5 maps + Nightmare),
                WaveRunScene (battle replay), MenuBackgroundScene
apps/api        Express: guest auth (JWT), player, summon, blacksmith, runs, leaderboard
packages/game-rules   pure, deterministic rules shared by client and server
  data/         heroes (23 heroes, 6 rarities, 6 classes), maps + monsters, items
  engine/       combat.js (tick-based auto-battle), run.js (idle run, speed x1/x2/x4, 8h cap)
  systems/      waves, stats, rewards, gacha, blacksmith, progression, player
packages/shared       constants (all balance numbers), zod validation, RNG
database/prisma       schema (Player + JSON state)
```

## How the idle Wave Run works

- **The server owns the result.** `POST /runs` picks a random seed and snapshots the team's stats. From then
  on, the run is a pure function of (seed, team, time), simulated lazily only as far as real time has reached.
- **The browser replays the same simulation.** It re-runs each wave with the same engine and seed, so every
  hit on screen is the real result (GDD 10: Battle Log + Seed). It resyncs with the server every 10–20 seconds.
- **Time runs while you're away.** Closing the browser doesn't stop the run, which keeps going up to 8 hours.
- **Losing still pays.** You get 100% of the rewards collected. Stop / Claim credits gold, token, stones,
  items and EXP, and updates Best Wave, team slots and checkpoints.

## Decisions made where the GDD is still open

| Topic | Choice |
|---|---|
| Idle time limit | 8 hours per run |
| Map Boss revive | Yes, at 25% HP |
| Front / back row | By class: Warrior, Tank and Assassin in front; Archer, Mage and Healer behind |
| Stamina | 10 max, +1 every 20 minutes, 1 per run |
| Summoned heroes | NFT heroes (stored off-chain for now; minting is Phase 3) |
| Nightmare formula | Exactly as GDD 5.6 (×3 per cycle), so W251 is easier than W250. Revisit during balancing |

## Not built yet

- **Market** (Gold top-up with crypto, NFT trading), **Wallet** and **smart contracts**: Phase 3. The Market
  screen is a UI preview only; no payments of any kind are possible.
- **Login with Email**, **Invite rewards**, **Leaderboard UI** (the API exists), **PvP/Raid**. Socket.IO is
  not used yet because nothing needs real-time.
