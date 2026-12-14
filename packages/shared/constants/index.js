// Tunable values (⚙️ ปรับได้ in the GDD / UI docs) live here so balancing is one file.

export const RARITIES = Object.freeze(['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic']);
export const RARITY_LABEL = Object.freeze({
  common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic',
});
// Frame colours per rarity (UI doc 3.2).
export const RARITY_COLOR = Object.freeze({
  common: '#9ca3af', uncommon: '#4ade80', rare: '#38bdf8', epic: '#c084fc', legendary: '#fbbf24', mythic: '#f43f5e',
});
export const RARITY_STAT_MULT = Object.freeze({ common: 1, uncommon: 1.3, rare: 1.7, epic: 2.2, legendary: 2.9, mythic: 3.8 });

export const CLASSES = Object.freeze(['warrior', 'tank', 'archer', 'mage', 'healer', 'assassin']);
export const FRONT_ROW_CLASSES = Object.freeze(['warrior', 'tank', 'assassin']);
export const ELEMENTS = Object.freeze(['fire', 'water', 'earth', 'wind', 'light', 'dark']);

// Item slots (UI doc 5.4) and which weapon kinds each class may use (5.4.1).
export const ITEM_SLOTS = Object.freeze(['weapon', 'armor', 'boots']);
export const WEAPONS_BY_CLASS = Object.freeze({
  warrior: ['sword', 'axe'],
  tank: ['hammer', 'swordShield'],
  archer: ['bow', 'crossbow'],
  mage: ['staff', 'scepter'],
  healer: ['scepter', 'tome'],
  assassin: ['dagger', 'claw'],
});

// Free Hero stats are ~60% of an NFT hero of the same rarity (GDD 6.2).
export const FREE_HERO_STAT_MULT = 0.6;
export const LEVEL_CAP = Object.freeze({ free: 20, nft: 60 });
export const STAT_PER_LEVEL = 0.06;
export const STAT_PER_PLUS = 0.08;
export const MAX_PLUS = 10;

// Enhancement success rates for heroes and items (UI doc 5.6).
export const ENHANCE_SUCCESS = Object.freeze([1, 1, 1, 0.75, 0.75, 0.75, 0.5, 0.5, 0.3, 0.3]); // index = current plus
export const heroEnhanceGold = (plus) => 1000 * (plus + 1);
export const itemEnhanceGold = (plus) => 300 * (plus + 1);
export const itemEnhanceStones = (plus) => plus + 1;

// Endless wave structure (GDD 4.1, 4.2, 5.6).
export const WAVES_PER_MAP = 50;
export const MAPS_PER_CYCLE = 5;
export const WAVES_PER_CYCLE = WAVES_PER_MAP * MAPS_PER_CYCLE;
export const MINI_BOSS_EVERY = 10;
export const MAP_MULTIPLIER = 1.5;
export const NIGHTMARE_MULTIPLIER = 3;
export const WAVE_GROWTH = 0.06;
export const MINI_BOSS_MULT = 2.5;
export const MAP_BOSS_MULT = 5;

// HP recovery between waves (GDD 4.7): fraction of max HP.
export const REGEN = Object.freeze({ wave: 0.05, miniBoss: 0.15, mapBoss: 0.35, mapBossRevive: 0.25 });

// Team slots unlocked by Best Wave (GDD 4.6).
export const TEAM_SLOT_UNLOCKS = Object.freeze([
  { slots: 3, wave: 0 }, { slots: 4, wave: 50 }, { slots: 5, wave: 100 }, { slots: 6, wave: 150 },
  { slots: 7, wave: 250 }, { slots: 8, wave: 350 }, { slots: 9, wave: 500 }, { slots: 10, wave: 750 },
  { slots: 11, wave: 1000 }, { slots: 12, wave: 1500 },
]);

// Run timing: the simulation runs in ticks. At speed x1 one tick = 100 ms.
export const TICK_MS = 100;
export const WAVE_TRANSITION_TICKS = 20;
export const WAVE_TIMEOUT_TICKS = 900; // a wave that lasts longer ends the run (stalemate guard)
export const RUN_SPEEDS = Object.freeze([1, 2, 4]);
export const MAX_RUN_REAL_MS = 8 * 60 * 60 * 1000; // idle cap ❓ TBD in GDD 5.5 — 8 hours for now

// Stamina (GDD 5.4).
export const STAMINA_MAX = 10;
export const STAMINA_REGEN_MS = 20 * 60 * 1000;
export const RUN_STAMINA_COST = 1;

// Economy.
export const STARTING_GOLD = 10000;
export const GOLD_PER_WAVE = 30;
export const FREE_HERO_GOLD_SHARE = 0.4; // Free heroes farm gold at a lower rate (GDD 6.3)
export const TOKEN_PER_WAVE = 0.05; // only NFT heroes earn token
export const REWARD_PER_MAP = 0.2; // +20% per map
export const REWARD_PER_CYCLE = 2; // x2 per Nightmare cycle

// Gacha (GDD 5.1, UI doc 6).
export const SUMMON_RATES = Object.freeze({ mythic: 0.005, legendary: 0.02, epic: 0.08, rare: 0.2, uncommon: 0.3, common: 0.395 });
export const SUMMON_COST = Object.freeze({ gold: { 1: 1000, 10: 9000 }, token: { 1: 10, 10: 90 } });
export const PITY_LIMIT = 50; // guaranteed Epic+ on the 50th pull without one

export const API_ERRORS = Object.freeze({
  NOT_ENOUGH_GOLD: 'NOT_ENOUGH_GOLD',
  NOT_ENOUGH_TOKEN: 'NOT_ENOUGH_TOKEN',
  NOT_ENOUGH_STAMINA: 'NOT_ENOUGH_STAMINA',
  HERO_LOCKED: 'HERO_LOCKED',
});
