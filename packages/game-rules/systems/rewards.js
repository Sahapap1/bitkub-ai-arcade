import {
  RARITIES, GOLD_PER_WAVE, FREE_HERO_GOLD_SHARE, TOKEN_PER_WAVE,
} from '@pwd/shared/constants';
import { createRng, hashSeed, pick, weightedPick } from '@pwd/shared/utils';
import { ALL_WEAPON_KINDS } from '../data/items.js';
import { waveInfo, rewardMultiplier } from './waves.js';

export const emptyLoot = () => ({ gold: 0, token: 0, stones: 0, tickets: 0, exp: 0, items: [] });

export function addLoot(total, loot) {
  total.gold += loot.gold;
  total.token = Math.round((total.token + loot.token) * 1000) / 1000;
  total.stones += loot.stones;
  total.tickets += loot.tickets;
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
 * Loot for clearing one wave. Deterministic per (seed, wave) so the browser can show
 * the same numbers live that the server will pay out.
 * team: [{ nft }]
 */
export function waveRewards({ wave, seed, team }) {
  const info = waveInfo(wave);
  const rng = createRng(hashSeed(seed, wave, 29));
  const mult = rewardMultiplier(wave);
  const nft = team.filter((h) => h.nft).length;
  const share = (nft + (team.length - nft) * FREE_HERO_GOLD_SHARE) / team.length;
  const bossMult = info.isMapBoss ? 20 : info.isMiniBoss ? 5 : 1;

  const loot = emptyLoot();
  loot.gold = Math.round(GOLD_PER_WAVE * (1 + 0.05 * info.inCycle) * mult * share * bossMult);
  // Token only from NFT heroes, in proportion to how many are in the team (GDD 6.3).
  loot.token = Math.round(TOKEN_PER_WAVE * mult * (nft / team.length) * bossMult * 1000) / 1000;
  loot.stones = (info.isMapBoss ? 10 : info.isMiniBoss ? 3 : rng() < 0.3 ? 1 : 0) * (1 + info.cycle);
  loot.tickets = info.isMapBoss ? 1 : 0;
  loot.exp = Math.round(20 * (1 + 0.05 * info.inCycle) * mult * (info.isMapBoss ? 5 : info.isMiniBoss ? 2 : 1));

  const itemCount = info.isMapBoss ? 2 : info.isMiniBoss ? (rng() < 0.5 ? 1 : 0) : rng() < 0.06 ? 1 : 0;
  for (let n = 0; n < itemCount; n += 1) {
    const roll = rng();
    const slot = roll < 0.4 ? 'weapon' : roll < 0.7 ? 'armor' : 'boots';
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
