import { TEAM_SLOT_UNLOCKS, LEVEL_CAP } from '@pwd/shared/constants';

/** The next team slot to buy and its Gold price, or null when the team has 8 (GDD v5.0 4.4). */
export function nextTeamSlot(teamSlots) {
  return TEAM_SLOT_UNLOCKS.find((u) => u.slots === teamSlots + 1) ?? null;
}

export const expToNext = (level) => Math.round(80 * level ** 1.5);
export const levelCap = () => LEVEL_CAP;

/** Adds EXP and levels the hero up (mutates). Returns levels gained. */
export function addExp(hero, exp) {
  const cap = levelCap(hero);
  const startLevel = hero.level;
  hero.exp += exp;
  while (hero.level < cap && hero.exp >= expToNext(hero.level)) {
    hero.exp -= expToNext(hero.level);
    hero.level += 1;
  }
  if (hero.level >= cap) hero.exp = 0;
  return hero.level - startLevel;
}
