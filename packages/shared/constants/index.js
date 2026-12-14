// Game constants for the Idle Team RPG (../../../idle-team-rpg-game-design.md).
//
// Values marked "GDD" are decided in the design document.
// Everything inside PROTOTYPE is a placeholder for a topic the GDD lists as open (section 12):
// tune or replace freely; nothing there is a design decision.

// ---------- Decided in the GDD ----------
export const RARITIES = Object.freeze(['common', 'uncommon', 'epic', 'legendary']); // GDD 3.2 / 8.2
export const RARITY_LABEL = Object.freeze({ common: 'Common', uncommon: 'Uncommon', epic: 'Epic', legendary: 'Legendary' });
export const RARITY_COLOR = Object.freeze({ common: '#9ca3af', uncommon: '#4ade80', epic: '#c084fc', legendary: '#fbbf24' });

export const MAX_STARS = Object.freeze({ common: 1, uncommon: 2, epic: 3, legendary: 5 }); // GDD 3.6
export const PASSIVE_COUNT = Object.freeze({ common: [1, 1], uncommon: [1, 2], epic: [2, 2], legendary: [3, 3] }); // GDD 5.6

export const STATS = Object.freeze(['hp', 'atk', 'def', 'matk', 'mdef', 'aspd']); // GDD 3.7 (no crit)
export const STAT_LABEL = Object.freeze({ hp: 'HP', atk: 'ATK', def: 'DEF', matk: 'MATK', mdef: 'MDEF', aspd: 'ATK SPD' });
export const DAMAGE_TYPES = Object.freeze(['physical', 'magic']); // GDD 5.4

export const CLASSES = Object.freeze(['warrior', 'tank', 'archer', 'mage', 'healer', 'assassin']);

export const EQUIPMENT_SLOTS = Object.freeze(['weapon', 'armor', 'helmet', 'gloves', 'boots', 'accessory']); // GDD 8.1
export const SLOT_LABEL = Object.freeze({ weapon: 'Weapon', armor: 'Armor', helmet: 'Helmet', gloves: 'Gloves', boots: 'Boots', accessory: 'Accessory' });

export const TEAM_MIN_SLOTS = 3; // GDD 4.1
export const TEAM_MAX_SLOTS = 12;
export const FORMATION = Object.freeze({ rows: 2, cols: 6 }); // GDD 4.2: grid is presentation only

export const BATTLE_SPEEDS = Object.freeze([1, 2, 3]); // GDD 2.1
export const OFFLINE_CAP_MS = 8 * 60 * 60 * 1000; // GDD 2.2

// ---------- PROTOTYPE placeholders (GDD 12: open topics) ----------
export const PROTOTYPE = Object.freeze({
  // Simulation timing (engine detail, not design)
  TICK_MS: 100,
  STAGE_TRANSITION_TICKS: 20, // walk to the next Stage after a Victory
  RETRY_DELAY_TICKS: 25, // pause before an automatic retry
  WAVE_TIMEOUT_TICKS: 1500, // safety net: a wave lasting 150 s counts as Defeat (avoids endless heal loops)

  // Hero progression — GDD 3.5 / 3.6: caps and costs are not finalized
  LEVEL_CAP: { common: 20, uncommon: 30, epic: 45, legendary: 60 },
  STAR_STAT_BONUS: 0.2, // +20% stats per star above 1★
  STAR_SKILL_BONUS: 0.15, // +15% active-skill power per star above 1★
  STAR_PASSIVE_BONUS: 0.25, // +25% passive value per star above 1★
  starUpgradeDuplicates: (star) => star, // 1★→2★ uses 1 duplicate, 2★→3★ uses 2, ...
  expToNext: (level) => Math.round(40 * level ** 1.35),

  // Team capacity — GDD 12.1 is the open question; option A (stage-based) is used as a placeholder
  TEAM_SLOT_UNLOCKS: [
    { slots: 3, stage: 0 }, { slots: 4, stage: 10 }, { slots: 5, stage: 20 }, { slots: 6, stage: 30 },
    { slots: 7, stage: 40 }, { slots: 8, stage: 50 }, { slots: 9, stage: 60 }, { slots: 10, stage: 70 },
    { slots: 11, stage: 80 }, { slots: 12, stage: 90 },
  ],

  // Areas / stages — GDD 6.3: stage counts not finalized
  STAGES_PER_AREA: 20,
  BOSS_STAGES_IN_AREA: { 10: 'mid', 20: 'area' }, // GDD 6.5: placement is custom per stage
  wavesForStage: (stageInArea) => 2 + Math.floor((stageInArea - 1) / 7), // 2 → 4 waves inside an Area
  monstersPerWave: (areaIndex) => (areaIndex >= 2 ? 4 : 3),
  monsterScaling: (level) => 0.8 * (1 + 0.16 * (level - 1) + 0.0035 * (level - 1) ** 2), // GDD 6.6 hybrid: ~linear early, faster later

  // Rewards — GDD 7: formulas not finalized
  BASE_EXP: 60,
  BASE_GOLD: 15,
  stageMultiplier: (stage) => 1 + 0.1 * (stage - 1),
  areaMultiplier: (areaIndex) => 1.3 ** areaIndex,

  // Equipment drops — GDD 7.4 / 8.7: counts and probabilities not finalized
  EQUIP_DROP_ROLLS: 2,
  EQUIP_DROP_CHANCE: 0.14,
  EQUIP_BOSS_BONUS: 0.3,
  SET_DROP_CHANCE: 0.008,
  SET_BOSS_BONUS: 0.05,
  AREA_RARITY_WEIGHTS: [
    { common: 70, uncommon: 25, epic: 5, legendary: 0 },
    { common: 55, uncommon: 32, epic: 11, legendary: 2 },
    { common: 40, uncommon: 38, epic: 18, legendary: 4 },
    { common: 30, uncommon: 40, epic: 24, legendary: 6 },
    { common: 20, uncommon: 40, epic: 30, legendary: 10 },
  ],
  AFFIX_COUNT: { common: 1, uncommon: 2, epic: 3, legendary: 4 },
  ITEM_RARITY_MULT: { common: 1, uncommon: 1.5, epic: 2.3, legendary: 3.5 },
  itemAreaMult: (areaIndex) => 1 + 0.8 * areaIndex,

  // Salvage — GDD 8.9: reward type deferred; Gold is a stand-in so Bulk Salvage does something
  SALVAGE_GOLD: { common: 20, uncommon: 60, epic: 200, legendary: 600 },

  // Summon — GDD 3.1: rates not finalized; no pity system in the GDD
  SUMMON_RATES: { common: 0.6, uncommon: 0.3, epic: 0.085, legendary: 0.015 },
  SUMMON_COST: { 1: 1000, 10: 9000 },
  STARTING_GOLD: 10000, // enough for one 10x summon
});

export const API_ERRORS = Object.freeze({
  UNAUTHORIZED: 'UNAUTHORIZED',
  VALIDATION: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
});
