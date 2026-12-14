import {
  TEAM_SLOT_UNLOCKS, WAVES_PER_MAP, WAVES_PER_CYCLE, STAMINA_MAX, STAMINA_REGEN_MS, LEVEL_CAP,
} from '@pwd/shared/constants';

export function teamSlotsFor(bestWave) {
  return TEAM_SLOT_UNLOCKS.filter((u) => bestWave >= u.wave).at(-1).slots;
}

/** Next team slot and the Best Wave it needs, or null at 12. */
export function nextSlotUnlock(bestWave) {
  return TEAM_SLOT_UNLOCKS.find((u) => bestWave < u.wave) ?? null;
}

/** Checkpoints = first wave of every map whose previous Map Boss was beaten (GDD 4.4). */
export function unlockedCheckpoints(bestWave) {
  const list = [1];
  for (let w = WAVES_PER_MAP; w <= bestWave; w += WAVES_PER_MAP) list.push(w + 1);
  return list;
}

export const isCheckpoint = (wave, bestWave) => unlockedCheckpoints(bestWave).includes(wave);
export const unlockedCycles = (bestWave) => Math.floor(bestWave / WAVES_PER_CYCLE) + 1;

/** Stamina after regeneration since `updatedAt`. */
export function staminaNow(stamina, now) {
  if (stamina.value >= STAMINA_MAX) return { value: stamina.value, updatedAt: now, nextAt: null };
  const gained = Math.floor((now - stamina.updatedAt) / STAMINA_REGEN_MS);
  const value = Math.min(STAMINA_MAX, stamina.value + gained);
  const updatedAt = value >= STAMINA_MAX ? now : stamina.updatedAt + gained * STAMINA_REGEN_MS;
  return { value, updatedAt, nextAt: value >= STAMINA_MAX ? null : updatedAt + STAMINA_REGEN_MS };
}

export const expToNext = (level) => Math.round(80 * level ** 1.5);
export const levelCap = (hero) => (hero.nft ? LEVEL_CAP.nft : LEVEL_CAP.free);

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
