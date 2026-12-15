// Game constants for GDD / UI v5.0–v5.3. Values marked ⚙️ are tunable prototype values
// (GDD "⚙️ tunable"); values marked ❓ are placeholders for open questions (GDD section 12).

export const RARITIES = Object.freeze(['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic']);
export const RARITY_LABEL = Object.freeze({
  common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic',
});
// Frame colours per rarity (UI v5.3 8.1 JRPG palette).
export const RARITY_COLOR = Object.freeze({
  common: '#8b9bb4', uncommon: '#38b764', rare: '#3b82f6', epic: '#a855f7', legendary: '#f59e0b', mythic: '#ef4444',
});
export const RARITY_STAT_MULT = Object.freeze({ common: 1, uncommon: 1.3, rare: 1.7, epic: 2.2, legendary: 2.9, mythic: 3.8 });

export const CLASSES = Object.freeze(['warrior', 'tank', 'archer', 'mage', 'healer', 'assassin']);
export const FRONT_ROW_CLASSES = Object.freeze(['warrior', 'tank', 'assassin']);

// Items: 5 slots per hero (GDD v5.0 5.3). Weapons are limited by class; the rest fit everyone.
export const ITEM_SLOTS = Object.freeze(['weapon', 'hat', 'shirt', 'pants', 'shoes']);
// Only Epic+ heroes and items are NFTs and can be sold on the Marketplace (GDD v5.0 6).
export const NFT_RARITIES = Object.freeze(['epic', 'legendary', 'mythic']);
// Hero Market (Epic+ heroes, priced in Gold; no smart contract involved).
export const MARKET_FEE_PCT = 5; // taken from the seller's proceeds and burned
export const MARKET_MIN_PRICE = 100;
export const MARKET_MAX_PRICE = 100_000_000;
export const MARKET_MAX_LISTINGS = 10; // active listings per seller
// KUB-priced listings: the buyer pays the seller's wallet directly (plain transfer, no contract, so no fee can be taken).
export const MARKET_KUB_MIN = '0.0001';
export const MARKET_KUB_MAX = '1000000';
export const MARKET_RESERVE_MS = 15 * 60 * 1000; // a buyer holds a KUB listing this long while paying
export const isNftRarity = (rarity) => NFT_RARITIES.includes(rarity);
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

// Dungeon (GDD v5.0 3): 5 maps, all open from the start, 10 stages each. Stage 8 = Mini-Boss, Stage 10 = Map Boss.
// Normal is equally hard on every map; Nightmare (per map, after its Normal Stage 10) is much harder.
export const STAGES_PER_RUN = 10;
export const MINI_BOSS_STAGE = 8;
export const BOSS_STAGE = 10;
export const MAP_COUNT = 5;
export const STAGE_BASE = 2.4; // ⚙️ enemy multiplier at Stage 1 (Normal) — balance: starters Lv1 reach Stage 5-6
export const STAGE_GROWTH = 0.5; // ⚙️ +0.5 per stage
export const NIGHTMARE_MULTIPLIER = 40; // ⚙️ Nightmare vs Normal: Epic+Legendary teams reach the boss, Legendary/Mythic clear it
export const MINI_BOSS_MULT = 2.5;
export const MAP_BOSS_MULT = 5;

// HP recovery between stages (GDD v5.0 4.3). A new Run (after Stage 10, a wipe or a map switch) is full HP for all.
// The only way back during a Run is the Resurrection of Legendary+ Healers.
export const REGEN = Object.freeze({ stage: 0.05, miniBoss: 0.15 });
// Healer Resurrection (GDD 4.3) ⚙️: per Run charges and HP by rarity; cast time in ticks.
export const RESURRECTION = Object.freeze({ legendary: { charges: 1, hp: 0.25 }, mythic: { charges: 2, hp: 0.4 } });
export const RESURRECT_CAST_TICKS = 15; // 1.5 s at x1

// Team slots 3 → 6 max (GDD v5.2 4.4): Gold only, bought in order at the Blacksmith ⚙️ (4.92M in all).
export const TEAM_SLOT_UNLOCKS = Object.freeze([
  { slots: 3, cost: 0 }, { slots: 4, cost: 720_000 }, { slots: 5, cost: 1_500_000 }, { slots: 6, cost: 2_700_000 },
]);
export const START_TEAM_SLOTS = 3;
export const MAX_TEAM_SLOTS = 6;
// v5.0 prices of slots 7 and 8, refunded when an old save is capped at 6 slots (v5.2).
export const LEGACY_SLOT_REFUND = Object.freeze({ 7: 2_200_000, 8: 3_200_000 });

// Run timing: the simulation runs in ticks. At speed x1 one tick = 100 ms.
export const TICK_MS = 100;
export const WAVE_TRANSITION_TICKS = 20; // continuous walk to the next stage, no idle gap (GDD v5.3 4.2)
export const GAME_SPEED = 1.5; // locked for good (GDD v5.0 4.2): no x1/x2/x3, no AUTO button
// Stages have no time limit. To guarantee every stage ends, damage on both sides ramps up after
// ENRAGE_AFTER_TICKS (+ENRAGE_STEP per 10 s). Engine detail, not a design rule.
export const ENRAGE_AFTER_TICKS = 600;
export const ENRAGE_STEP = 0.25;
// After Stage 10 or a wipe (GDD v5.3 4.1): wait for the final Death animation (last hero / Stage 10 boss, 6–8 frames
// at 10 fps), then the farm summary shows and Stage 1 starts again after a short fade (UI v5.3 2.8).
export const DEATH_WAIT_MS = 900; // ⚙️ longest death row (8 frames @ 10 fps) + a beat
export const RUN_RESTART_MS = 1500; // short fade back to Stage 1 ⚙️
export const SUMMARY_SHOW_MS = 4000;
// Switching tabs does not pause (GDD v5.0 9). Closing the page does (pagehide), and as a fallback a Run pauses when
// no heartbeat came for this long (background tabs throttle timers to about once a minute) ⚙️.
export const HEARTBEAT_TIMEOUT_MS = 3 * 60 * 1000;
export const HEARTBEAT_EVERY_MS = 2000;

// Skills fire on a cooldown (GDD 5.4). First cast of a stage comes after half the cooldown.
export const SKILL_FIRST_CAST = 0.5;

// Combat caps for the v5.0 stats ⚙️.
export const EVA_CAP = 40; // % chance to dodge a hit
export const CRIT_RES_CAP = 100;

// Bag (GDD v5.0 4.5). Gold does not use slots.
export const BAG_START_SLOTS = 100;
// ❓ GDD 4.11: Bag full → proposed: new items turn into Gold automatically.
export const ITEM_GOLD_VALUE = Object.freeze({ common: 50, uncommon: 120, rare: 300, epic: 800, legendary: 2000, mythic: 5000 });
// [Sell for Gold] (GDD v5.2 5.4): base value by rarity, +10% per enhance level ⚙️ (+10 = ×2).
export const HERO_GOLD_VALUE = Object.freeze({ common: 200, uncommon: 500, rare: 1500, epic: 5000, legendary: 20000, mythic: 50000 });
export const SELL_PLUS_BONUS = 0.1;
export const heroSellGold = (rarity, plus = 0) => Math.round(HERO_GOLD_VALUE[rarity] * (1 + SELL_PLUS_BONUS * plus));
export const itemSellGold = (rarity, plus = 0) => Math.round(ITEM_GOLD_VALUE[rarity] * (1 + SELL_PLUS_BONUS * plus));

// Economy: Gold only. Farming by map (GDD v5.0 3.1) ⚙️.
export const STARTING_GOLD = 10000;
export const GOLD_PER_STAGE = 40;
export const EXP_PER_STAGE = 25;
export const NIGHTMARE_REWARD = 6; // Gold / EXP ×6 in Nightmare

// Summon: Gold only (GDD 5.1, v3.0).
export const SUMMON_RATES = Object.freeze({ mythic: 0.003, legendary: 0.017, epic: 0.06, rare: 0.12, uncommon: 0.25, common: 0.55 }); // v4.0
export const SUMMON_COST = Object.freeze({ 1: 1000, 10: 9000 });
// Summons are paid with crypto coins only for now (plus the free coupons). Gold summon code stays; flip this to bring it back.
export const GOLD_SUMMON_ENABLED = false;
// New players start with no heroes and 3 free Common-only summon coupons (1 coupon = 1 summon, used once).
export const NEW_PLAYER_COUPONS = 3;
export const COUPON_RARITY = 'common';
export const COUPON_LOG_MAX = 30; // remembered request ids (replay protection)
export const PITY_LIMIT = 50; // ⚙️ guaranteed Epic+ on the 50th pull without one
