// Game constants for GDD / UI v3.0. Values marked ⚙️ are tunable prototype values
// (GDD "⚙️ ปรับได้"); values marked ❓ are placeholders for open questions (GDD section 12).

export const RARITIES = Object.freeze(['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic']);
export const RARITY_LABEL = Object.freeze({
  common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic',
});
// Frame colours per rarity (UI 5.2).
export const RARITY_COLOR = Object.freeze({
  common: '#9ca3af', uncommon: '#4ade80', rare: '#38bdf8', epic: '#c084fc', legendary: '#fbbf24', mythic: '#f43f5e',
});
export const RARITY_STAT_MULT = Object.freeze({ common: 1, uncommon: 1.3, rare: 1.7, epic: 2.2, legendary: 2.9, mythic: 3.8 });

export const CLASSES = Object.freeze(['warrior', 'tank', 'archer', 'mage', 'healer', 'assassin']);
export const FRONT_ROW_CLASSES = Object.freeze(['warrior', 'tank', 'assassin']);

// Items: 2 slots per hero, weapon + armor (GDD 5.2, v3.0). Weapons are limited by class.
export const ITEM_SLOTS = Object.freeze(['weapon', 'armor']);
export const WEAPONS_BY_CLASS = Object.freeze({
  warrior: ['sword', 'axe'],
  tank: ['hammer', 'swordShield'],
  archer: ['bow', 'crossbow'],
  mage: ['staff', 'scepter'],
  healer: ['scepter', 'tome'],
  assassin: ['dagger', 'claw'],
});

// Heroes: every hero is an NFT (GDD 4.9, v3.0).
export const LEVEL_CAP = 60; // ⚙️
export const STAT_PER_LEVEL = 0.06; // ⚙️
export const STAT_PER_PLUS = 0.08; // ⚙️
export const MAX_PLUS = 10;

// Enhancement (GDD 5.2): same success table for heroes and items.
export const ENHANCE_SUCCESS = Object.freeze([1, 1, 1, 0.75, 0.75, 0.75, 0.5, 0.5, 0.3, 0.3]); // index = current plus
export const heroEnhanceGold = (plus) => 1000 * (plus + 1); // ⚙️ + 1 duplicate
export const itemEnhanceGold = (plus) => 500 * (plus + 1); // ⚙️ Gold only (v3.0: no stones)

// Endless wave structure (GDD 4.1, 4.2, 5.4).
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
export const RUN_SPEEDS = Object.freeze([1, 2, 3]); // GDD 4.5
// Waves have no time limit (GDD 4.1). To guarantee every wave ends, damage on both sides
// ramps up after ENRAGE_AFTER_TICKS (+ENRAGE_STEP per 10 s). Engine detail, not a design rule.
export const ENRAGE_AFTER_TICKS = 600;
export const ENRAGE_STEP = 0.25;
export const DEFEAT_SCREEN_MS = 1000; // "ทีมพ่ายแพ้" screen (GDD 4.3 / UI 2.10) ⚙️
// ❓ GDD 5.3 #4: does AUTO restart while offline? Placeholder: only while the player was seen
// within ONLINE_WINDOW_MS of the wipe. An offline wipe waits; AUTO restarts when the player returns.
export const ONLINE_WINDOW_MS = 30 * 1000;

// Skills fire on a cooldown (GDD 4.5, v3.0). First cast of a wave comes after half the cooldown.
export const SKILL_FIRST_CAST = 0.5;

// Run Buff (GDD 4.8).
export const BUFF_EVERY = 12;
export const BUFF_CHOICES = 3;
export const BUFF_MAX = 8;
export const BUFF_UNCOMMON_CHANCE = 0.3; // ❓ rate not decided

// Bag (GDD 4.11). Gold does not use slots.
export const BAG_START_SLOTS = 50;
// ❓ GDD 4.11: Bag full → proposed: new items turn into Gold automatically.
export const ITEM_GOLD_VALUE = Object.freeze({ common: 50, uncommon: 120, rare: 300, epic: 800, legendary: 2000, mythic: 5000 });

// Economy: Gold only (GDD 7.1, v3.0).
export const STARTING_GOLD = 10000; // ⚙️
export const GOLD_PER_WAVE = 30; // ⚙️
export const REWARD_PER_MAP = 0.2; // +20% per map
export const REWARD_PER_CYCLE = 2; // x2 per Nightmare cycle

// Summon: Gold only (GDD 5.1, v3.0).
export const SUMMON_RATES = Object.freeze({ mythic: 0.005, legendary: 0.02, epic: 0.08, rare: 0.2, uncommon: 0.3, common: 0.395 });
export const SUMMON_COST = Object.freeze({ 1: 1000, 10: 9000 });
export const PITY_LIMIT = 50; // ⚙️ guaranteed Epic+ on the 50th pull without one
