import { PROTOTYPE, RARITIES } from '@pwd/shared/constants';
import { pick, weightedPick } from '@pwd/shared/utils';
import { HERO_CATALOG } from '../data/heroes.js';

/** Hero Summoning (GDD 3.1). Rates are prototype values; the GDD has no pity system. */
export function rollSummon(rng, count) {
  return Array.from({ length: count }, () => {
    const rarity = weightedPick(rng, PROTOTYPE.SUMMON_RATES);
    return pick(rng, HERO_CATALOG.filter((h) => h.rarity === rarity)).id;
  });
}

export const summonRateTable = () => [...RARITIES].reverse().map((r) => ({ rarity: r, rate: PROTOTYPE.SUMMON_RATES[r] }));
