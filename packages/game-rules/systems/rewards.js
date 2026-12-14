import { PROTOTYPE, EQUIPMENT_SLOTS } from '@pwd/shared/constants';
import { createRng, hashSeed, pick, weightedPick } from '@pwd/shared/utils';
import { WEAPON_TYPES, AFFIXES, SETS, affixPool } from '../data/equipment.js';
import { stageInfo } from './stages.js';

export const emptyLoot = () => ({ gold: 0, exp: 0, items: [], victories: 0, defeats: 0 });

export function addLoot(total, loot) {
  total.gold += loot.gold;
  total.exp += loot.exp;
  total.items.push(...loot.items);
  return total;
}

/** Rolls affixes: weighted type, no duplicate type on one item, values skewed low (GDD 8.5 / 8.6). */
function rollAffixes(rng, slot, count, fixed = []) {
  const taken = new Set(fixed.map((a) => a.id));
  const out = [...fixed];
  while (out.length < count) {
    const pool = affixPool(slot).filter((id) => !taken.has(id));
    if (!pool.length) break;
    const id = weightedPick(rng, Object.fromEntries(pool.map((p) => [p, AFFIXES[p].weight])));
    const a = AFFIXES[id];
    out.push({ id, value: Math.round(a.min + (a.max - a.min) * rng() ** 2) });
    taken.add(id);
  }
  return out;
}

/** Creates one equipment item from an Area pool (GDD 8.7). */
export function generateItem(rng, { uid, area, rarity, slot, set = null, now = 0 }) {
  const item = { uid, slot, kind: slot === 'weapon' ? pick(rng, Object.keys(WEAPON_TYPES)) : slot, rarity, area, set: set?.id ?? null, affixes: [], locked: false, obtainedAt: now };
  const fixed = set ? [{ id: set.fixedAffix, value: AFFIXES[set.fixedAffix].max, fixed: true }] : [];
  item.affixes = rollAffixes(rng, slot, PROTOTYPE.AFFIX_COUNT[rarity], fixed);
  return item;
}

/**
 * Rewards for one Victory (GDD 7). Deterministic per (seed, battle index) so the browser can show the
 * same numbers live. bonus = team utility affixes { goldGain, expGain, dropRate }.
 */
export function battleRewards({ stage, seed, index, bonus }) {
  const info = stageInfo(stage);
  const rng = createRng(hashSeed(seed, index, 31));
  const mult = PROTOTYPE.stageMultiplier(stage) * PROTOTYPE.areaMultiplier(info.areaIndex);
  const isBoss = Boolean(info.boss);
  const loot = {
    gold: Math.round(PROTOTYPE.BASE_GOLD * mult * (1 + bonus.goldGain / 100)),
    exp: Math.round(PROTOTYPE.BASE_EXP * mult * (1 + bonus.expGain / 100)),
    items: [],
  };
  const dropMult = 1 + bonus.dropRate / 100;
  const uid = (n) => `i${seed.toString(36)}${index.toString(36)}${n}`;
  // Fixed number of independent rolls; Stage number inside an Area never raises the chance (GDD 7.4).
  const chance = (PROTOTYPE.EQUIP_DROP_CHANCE + (isBoss ? PROTOTYPE.EQUIP_BOSS_BONUS : 0)) * dropMult;
  for (let r = 0; r < PROTOTYPE.EQUIP_DROP_ROLLS; r += 1) {
    if (rng() >= chance) continue;
    const rarity = weightedPick(rng, PROTOTYPE.AREA_RARITY_WEIGHTS[info.areaIndex]);
    loot.items.push(generateItem(rng, { uid: uid(r), area: info.areaIndex, rarity, slot: pick(rng, EQUIPMENT_SLOTS) }));
  }
  // One separate Set roll per Victory; boss bonus is additive (GDD 8.8).
  const set = SETS.find((s) => s.area === info.areaIndex);
  if (set && rng() < (PROTOTYPE.SET_DROP_CHANCE + (isBoss ? PROTOTYPE.SET_BOSS_BONUS : 0)) * dropMult) {
    loot.items.push(generateItem(rng, { uid: uid('s'), area: info.areaIndex, rarity: 'legendary', slot: pick(rng, EQUIPMENT_SLOTS), set }));
  }
  return loot;
}
