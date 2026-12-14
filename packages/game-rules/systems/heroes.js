import { PROTOTYPE, MAX_STARS } from '@pwd/shared/constants';
import { getHeroDef } from '../data/heroes.js';

export const levelCap = (heroId) => PROTOTYPE.LEVEL_CAP[getHeroDef(heroId).rarity];
export const maxStar = (heroId) => MAX_STARS[getHeroDef(heroId).rarity];

/**
 * Adds EXP to a { heroId, level, exp } record and returns a new record (GDD 7.2):
 * at the Level Cap EXP stops and excess is not stored.
 */
export function gainExp(h, amount) {
  const cap = levelCap(h.heroId);
  let { level, exp } = h;
  if (level >= cap) return { ...h, level: cap, exp: 0 };
  exp += amount;
  while (level < cap && exp >= PROTOTYPE.expToNext(level)) {
    exp -= PROTOTYPE.expToNext(level);
    level += 1;
  }
  return { ...h, level, exp: level >= cap ? 0 : exp };
}
