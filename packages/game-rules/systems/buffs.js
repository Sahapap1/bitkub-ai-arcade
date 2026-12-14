import { BUFF_EVERY, BUFF_CHOICES, BUFF_MAX, BUFF_UNCOMMON_CHANCE } from '@pwd/shared/constants';
import { createRng, hashSeed } from '@pwd/shared/utils';
import { BUFFS, getBuff, buffMods } from '../data/buffs.js';
import { fail } from './errors.js';

/** Waves 12, 24, 36, ... offer a buff choice (GDD 4.8). */
export const isBuffWave = (wave) => wave % BUFF_EVERY === 0;

/**
 * 3 different buffs for the choice at `wave`, deterministic per (run seed, wave).
 * Buffs already held are not offered (❓ GDD 4.8: stacking is undecided, so none for now).
 */
export function rollBuffChoices(seed, wave, owned = []) {
  const rng = createRng(hashSeed(seed, wave, 47));
  const held = new Set(owned);
  const choices = [];
  for (let i = 0; i < BUFF_CHOICES; i += 1) {
    const want = rng() < BUFF_UNCOMMON_CHANCE ? 'uncommon' : 'common';
    let pool = BUFFS.filter((b) => !held.has(b.id) && !choices.includes(b.id) && b.rarity === want);
    if (!pool.length) pool = BUFFS.filter((b) => !held.has(b.id) && !choices.includes(b.id));
    if (!pool.length) break;
    choices.push(pool[Math.floor(rng() * pool.length)].id);
  }
  return choices;
}

/** Buff ids active for a wave: a buff counts from `fromWave` until (not including) `until` if it was replaced. */
export const activeBuffIds = (buffs, wave) => buffs.filter((b) => b.fromWave <= wave && (b.until === undefined || wave < b.until)).map((b) => b.id);
/** Buffs the player holds now (the 8 slots), in pick order. */
export const heldBuffs = (buffs) => buffs.filter((b) => b.until === undefined);
export const modsForWave = (buffs, wave) => buffMods(activeBuffIds(buffs, wave));

/**
 * Applies the player's choice on the open offer. `replace` = index of the held buff to
 * replace when 8 are already held. `buffId` null = skip. The buff counts from the next
 * wave that has not been simulated yet (`fromWave`). Mutates run.
 */
export function chooseBuff(run, { buffId, replace }, fromWave) {
  const offer = run.offer ?? fail('NO_OFFER', 'ไม่มีบัฟให้เลือกตอนนี้');
  run.offer = null;
  if (buffId === null) return { skipped: true };
  if (!offer.choices.includes(buffId) || !getBuff(buffId)) fail('BAD_BUFF', 'บัฟนี้ไม่ได้อยู่ในตัวเลือก');
  // A buff being replaced stops counting from the same wave the new one starts.
  const held = heldBuffs(run.buffs);
  if (held.length >= BUFF_MAX) {
    if (replace === undefined || replace === null || !held[replace]) fail('BUFF_FULL', 'บัฟเต็ม 8 ตัว — เลือกบัฟเดิมที่จะแทนที่');
    held[replace].until = fromWave;
  }
  run.buffs.push({ id: buffId, fromWave });
  return { buffId };
}
