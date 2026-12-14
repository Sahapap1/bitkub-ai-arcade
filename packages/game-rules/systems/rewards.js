import { RARITIES, GOLD_PER_WAVE } from '@pwd/shared/constants';
import { createRng, hashSeed, pick, weightedPick } from '@pwd/shared/utils';
import { ALL_WEAPON_KINDS } from '../data/items.js';
import { waveInfo, rewardMultiplier } from './waves.js';

// Rewards are Gold, EXP and items (weapon / armor) only (GDD 4.11, v3.0). No hero drops.
export const emptyLoot = () => ({ gold: 0, exp: 0, items: [] });

export function addLoot(total, loot) {
  total.gold += loot.gold;
  total.exp += loot.exp;
  total.items.push(...loot.items);
  return total;
}

function rollItemRarity(rng, info) {
  // Later maps / cycles shift the odds upward.
  const bonus = info.mapIndex + info.cycle * 5 + (info.isMapBoss ? 2 : info.isMiniBoss ? 1 : 0);
  const base = { common: 50, uncommon: 30, rare: 14, epic: 5, legendary: 0.9, mythic: 0.1 };
  const weights = Object.fromEntries(RARITIES.map((r, i) => [r, base[r] * (1 + bonus * i * 0.35)]));
  return weightedPick(rng, weights);
}

/**
 * Loot for clearing one wave. Deterministic per (seed, wave, buffs) so the browser can show
 * the same numbers live that the server credits. mods: Run Buff totals (goldPct, dropPct).
 */
export function waveRewards({ wave, seed, mods = { goldPct: 0, dropPct: 0 } }) {
  const info = waveInfo(wave);
  const rng = createRng(hashSeed(seed, wave, 29));
  const mult = rewardMultiplier(wave);
  const bossMult = info.isMapBoss ? 20 : info.isMiniBoss ? 5 : 1; // Map Boss = special Gold bonus (GDD 4.3)

  const loot = emptyLoot();
  loot.gold = Math.round(GOLD_PER_WAVE * (1 + 0.05 * info.inCycle) * mult * bossMult * (1 + mods.goldPct / 100));
  loot.exp = Math.round(20 * (1 + 0.05 * info.inCycle) * mult * (info.isMapBoss ? 5 : info.isMiniBoss ? 2 : 1));

  const drop = 1 + mods.dropPct / 100;
  const itemCount = info.isMapBoss ? 2 : info.isMiniBoss ? (rng() < 0.5 * drop ? 1 : 0) : rng() < 0.06 * drop ? 1 : 0;
  for (let n = 0; n < itemCount; n += 1) {
    const slot = rng() < 0.5 ? 'weapon' : 'armor';
    loot.items.push({
      uid: `i${seed.toString(36)}${wave.toString(36)}${n}`,
      slot,
      kind: slot === 'weapon' ? pick(rng, ALL_WEAPON_KINDS) : slot,
      rarity: rollItemRarity(rng, info),
      plus: 0,
    });
  }
  return loot;
}
