import { RARITY_STAT_MULT, STAT_PER_LEVEL, STAT_PER_PLUS, ITEM_SLOTS } from '@pwd/shared/constants';
import { CLASS_INFO, getHeroDef } from '../data/heroes.js';
import { itemStats } from '../data/items.js';

const BASE = { hp: 600, atk: 60, def: 30, spd: 100 };

/**
 * Final combat stats of a hero instance, gear included.
 * hero: { heroId, level, plus, equip: { weapon, hat, shirt, pants, shoes } }, items: Map uid -> item
 */
export function heroStats(hero, items = new Map()) {
  const def = getHeroDef(hero.heroId);
  const cls = CLASS_INFO[def.class];
  const m = RARITY_STAT_MULT[def.rarity] * (1 + STAT_PER_LEVEL * (hero.level - 1)) * (1 + STAT_PER_PLUS * hero.plus);
  const s = {
    hp: Math.round(BASE.hp * cls.mult.hp * m),
    atk: Math.round(BASE.atk * cls.mult.atk * m),
    def: Math.round(BASE.def * cls.mult.def * m),
    // Speed grows slowly: rarity matters, level/plus barely do.
    spd: Math.round(BASE.spd * cls.mult.spd * (1 + 0.04 * Object.keys(RARITY_STAT_MULT).indexOf(def.rarity))),
    crit: cls.crit,
    critDmg: cls.critDmg,
    critRes: 0, // v5.0: lowers the enemy's crit chance
    eva: cls.eva ?? 0, // v5.0: % chance to dodge a hit
  };
  for (const slot of ITEM_SLOTS) {
    const item = hero.equip?.[slot] && items.get(hero.equip[slot]);
    if (!item) continue;
    for (const [k, v] of Object.entries(itemStats(item))) s[k] += v;
  }
  return s;
}

/** One number to compare heroes in lists. */
export const powerScore = (s) => Math.round(s.hp / 8 + s.atk * 2.2 + s.def * 1.5 + s.spd * 1.2 + s.crit * 3 + (s.critRes ?? 0) * 1.5 + (s.eva ?? 0) * 6);

export const heroRow = (heroId) => CLASS_INFO[getHeroDef(heroId).class].row;
