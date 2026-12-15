import { GOLD_PER_STAGE, EXP_PER_STAGE, NIGHTMARE_REWARD } from '@pwd/shared/constants';
import { createRng, hashSeed, pick, weightedPick } from '@pwd/shared/utils';
import { ALL_WEAPON_KINDS } from '../data/items.js';
import { stageInfo } from './waves.js';

// Rewards are Gold, EXP and items only (no hero drops). What a map gives follows its farm (GDD v5.0 3.1) ⚙️.
export const emptyLoot = () => ({ gold: 0, exp: 0, items: [] });

export function addLoot(total, loot) {
  total.gold += loot.gold;
  total.exp += loot.exp;
  total.items.push(...loot.items);
  return total;
}

// Gold / EXP weight and item drop chance per farm.
const FARM = {
  gold: { gold: 4, exp: 1, drop: 0.01, boss: 0.25 },
  exp: { gold: 1, exp: 4, drop: 0.02, boss: 0.4 },
  weapon: { gold: 1, exp: 1, drop: 0.18, boss: 2 },
  hatShirt: { gold: 1, exp: 1, drop: 0.18, boss: 2 },
  pantsShoes: { gold: 1, exp: 1, drop: 0.18, boss: 2 },
};
// Normal drops up to Rare; Nightmare drops Rare (base) to Mythic (GDD v5.0 3.2) ⚙️.
const RARITY_WEIGHTS = {
  normal: { common: 60, uncommon: 30, rare: 10 },
  nightmare: { rare: 40, epic: 42, legendary: 15, mythic: 3 },
};

function rollRarity(rng, info) {
  const base = RARITY_WEIGHTS[info.nightmare ? 'nightmare' : 'normal'];
  // Bosses shift the odds upward: the rarer half of the table counts more.
  const keys = Object.keys(base);
  const bonus = info.isMapBoss ? 1.2 : info.isMiniBoss ? 0.6 : (info.stage - 1) * 0.04;
  const w = Object.fromEntries(keys.map((r, i) => [r, base[r] * (1 + bonus * i)]));
  return weightedPick(rng, w);
}

/** Number of items: fractional counts roll for the remainder. */
const countFrom = (rng, x) => Math.floor(x) + (rng() < x - Math.floor(x) ? 1 : 0);

/**
 * Loot for clearing one stage. Deterministic per (seed, stage) so the browser shows the same numbers live
 * that the server credits. ctx = { mapIndex, nightmare } of the Run.
 */
export function stageRewards({ ctx, stage, seed }) {
  const info = stageInfo(ctx, stage);
  const farm = FARM[info.map.farm];
  const rng = createRng(hashSeed(seed, stage, 29));
  const boss = info.isMapBoss ? 6 : info.isMiniBoss ? 3 : 1;
  const nm = info.nightmare ? NIGHTMARE_REWARD : 1;
  const grow = 1 + 0.12 * (stage - 1);

  const loot = emptyLoot();
  loot.gold = Math.round(GOLD_PER_STAGE * farm.gold * grow * boss * nm);
  loot.exp = Math.round(EXP_PER_STAGE * farm.exp * grow * boss * nm);
  const chance = info.isMapBoss ? farm.boss : info.isMiniBoss ? farm.boss / 2 : farm.drop;
  const count = countFrom(rng, chance);
  for (let n = 0; n < count; n += 1) {
    const slot = pick(rng, info.map.drops);
    loot.items.push({
      uid: `i${seed.toString(36)}${stage.toString(36)}${n}`,
      slot,
      kind: slot === 'weapon' ? pick(rng, ALL_WEAPON_KINDS) : slot,
      rarity: rollRarity(rng, info),
      plus: 0,
    });
  }
  return loot;
}
