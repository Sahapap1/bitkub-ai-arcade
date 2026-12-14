# Pixel Wave Dungeon — Idle Team RPG (prototype)

Built from [`../idle-team-rpg-game-design.md`](../idle-team-rpg-game-design.md).
Stack: npm workspaces · React 19 + Vite + Tailwind v4 · Phaser 3 · Express 5 · Prisma (MySQL, optional).

```
packages/shared      constants (PROTOTYPE values live here), validation, utils (seeded RNG)
packages/game-rules  pure, deterministic rules: data/ (heroes, areas, equipment), systems/, engine/ (combat, run)
apps/api             Express API, server-authoritative (lazy run simulation from a server seed)
apps/web             React screens + Phaser battle view that replays the same battles
database/prisma      MySQL schema (used when DATABASE_URL is set; otherwise data/players.json)
```

## Run

```
npm install
npm run dev:api      # http://localhost:4100
npm run dev:web      # http://localhost:5180
npm test             # game-rules tests
node packages/game-rules/test/balance.js   # balance / wall report
```

## What follows the GDD (confirmed decisions)

- Rarities Common / Uncommon / Epic / Legendary; max ★ 1 / 2 / 3 / 5 via duplicates; passives 1 / 1–2 / 2 / 3.
- Stats HP, ATK, DEF, MATK, MDEF, Attack Speed. No crit, no elements. Physical (ATK vs DEF) and magic (MATK vs MDEF).
- One active skill on a cooldown (no energy). Real-time auto battle, speed 1x / 2x / 3x, random targets.
- KO with no revive, full HP after every battle. Waves follow immediately; HP and cooldowns carry over between waves.
- Victory → rewards and auto-advance. Defeat → no rewards, retry the same stage from wave 1.
- Stop takes effect after the current Stage. Offline progress is capped at 8 hours.
- Linear stages in Areas (visual + monster pool only). The next Area opens after the final stage and Area Boss.
  Bosses come with minions in the last wave and return later, scaled, with a stronger skill.
- Monster level = stage. Rewards are EXP / Gold / Equipment only. EXP is equal for all deployed heroes and is lost at the level cap.
- 6 equipment slots, 4 rarities; the weapon type sets ATK or MATK; armor = HP.
  Affixes are weighted, have no duplicate type per item, roll low more often and stack additively.
- Area item pools. Multiple drop rolls with a boss bonus. Legendary 6-piece sets: full-set bonus only, fixed + random affixes, separate roll.
- Unlimited inventory with sort, filter, lock and bulk salvage. One owner per item, free equip, no loadouts, no comparison.
- Team 3 → 12 slots on a 2×6 grid (position is presentation only).

## PROTOTYPE placeholders (not decided by the GDD)

All in `packages/shared/constants/index.js` → `PROTOTYPE`. They are tuning stand-ins, not decisions.

| Topic | Placeholder |
|---|---|
| Team slot unlock (GDD 12.1, open question) | Stage-based: 3 slots at start, +1 at stage 10, 20 … 90 |
| Level caps | C 20 · U 30 · E 45 · L 60 |
| Star cost / bonus | ★n → ★n+1 costs n duplicates; +20% stats, +15% skill, +25% passive per ★ |
| EXP curve | 40 × level^1.35 |
| Stages | 20 per Area, 5 Areas (100 stages); waves 2 → 16; boss stages 10 and 20 |
| Monster scaling | 0.8 × (1 + 0.16(L−1) + 0.0035(L−1)²) |
| Rewards | 60 EXP / 15 Gold base × stage × area multipliers |
| Drops | 2 rolls × 14% (+30% boss); set 0.8% (+5% boss); rarity weights per Area |
| Main stats of Helmet / Gloves / Boots / Accessory | DEF / Attack Speed / MDEF / ATK+MATK |
| Salvage reward | Gold (GDD defers the real reward) |
| Summon | Gold only, 1 000 / 9 000 for 10; rates 60 / 30 / 8.5 / 1.5%; no pity |
| Starting gold | 10 000 |
| Wave timeout | 150 s per wave = defeat (a safety net against endless stalemates) |

## Known design gaps to decide

- **Stall loop.** With auto-retry, a team that hits a wall earns nothing until the player changes something.
  The GDD has no farming of earlier stages (auto-advance only).
- **Speed applies offline too.** A 3x run also simulates at 3x while away (capped at 8 h of real time).
- Deferred by the GDD and not built: enhancement, comparison, auto salvage, dungeons, guild, player level, Web3.
