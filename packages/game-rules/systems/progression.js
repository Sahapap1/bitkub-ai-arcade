import { TEAM_SLOT_UNLOCKS, WAVES_PER_MAP, WAVES_PER_CYCLE, LEVEL_CAP } from '@pwd/shared/constants';

/** The next team slot to buy, with its Best Wave and Gold price, or null when the team has 8 (GDD 4.6). */
export function nextTeamSlot(teamSlots) {
  return TEAM_SLOT_UNLOCKS.find((u) => u.slots === teamSlots + 1) ?? null;
}

/** Checkpoints = first wave of every map whose previous Map Boss was beaten (GDD 4.4). */
export function unlockedCheckpoints(bestWave) {
  const list = [1];
  for (let w = WAVES_PER_MAP; w <= bestWave; w += WAVES_PER_MAP) list.push(w + 1);
  return list;
}

export const isCheckpoint = (wave, bestWave) => unlockedCheckpoints(bestWave).includes(wave);
export const unlockedCycles = (bestWave) => Math.floor(bestWave / WAVES_PER_CYCLE) + 1;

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
