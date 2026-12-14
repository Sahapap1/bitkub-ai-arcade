import { RARITIES, SUMMON_RATES, PITY_LIMIT } from '@pwd/shared/constants';
import { pick, weightedPick } from '@pwd/shared/utils';
import { HERO_CATALOG } from '../data/heroes.js';

const rank = (r) => RARITIES.indexOf(r);
const EPIC_UP = Object.fromEntries(Object.entries(SUMMON_RATES).filter(([r]) => rank(r) >= rank('epic')));
const RARE_UP = Object.fromEntries(Object.entries(SUMMON_RATES).filter(([r]) => rank(r) >= rank('rare')));

const heroOf = (rng, rarity) => pick(rng, HERO_CATALOG.filter((h) => h.rarity === rarity)).id;

/**
 * Summons `count` heroes. Pity: after PITY_LIMIT-1 pulls without Epic+, the next is Epic+.
 * A 10-pull always contains at least one Rare+ (UI doc 6.2).
 * Returns { heroIds, pity }.
 */
export function rollSummon(rng, { count, pity }) {
  const rarities = [];
  let p = pity;
  for (let i = 0; i < count; i += 1) {
    p += 1;
    let r = weightedPick(rng, SUMMON_RATES);
    if (p >= PITY_LIMIT && rank(r) < rank('epic')) r = weightedPick(rng, EPIC_UP);
    if (rank(r) >= rank('epic')) p = 0;
    rarities.push(r);
  }
  if (count === 10 && !rarities.some((r) => rank(r) >= rank('rare'))) {
    rarities[9] = weightedPick(rng, RARE_UP);
    if (rank(rarities[9]) >= rank('epic')) p = 0;
  }
  return { heroIds: rarities.map((r) => heroOf(rng, r)), pity: p };
}

/** Display table of rates (always shown in the Shop, GDD 5.1). */
export const summonRateTable = () => [...RARITIES].reverse().map((r) => ({ rarity: r, rate: SUMMON_RATES[r] }));
