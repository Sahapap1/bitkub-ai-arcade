import { BUFF_EVERY, BUFF_CHOICES, BUFF_MAX, BUFF_UNCOMMON_CHANCE, BUFF_CATEGORY_ORDER } from '@pwd/shared/constants';
import { createRng, hashSeed } from '@pwd/shared/utils';
import { BUFFS, getBuff, buffMods } from '../data/buffs.js';
import { fail } from './errors.js';

/** Waves 12, 24, 36, ... offer a buff choice (GDD 4.8). */
export const isBuffWave = (wave) => wave % BUFF_EVERY === 0;

/**
 * 2 different buffs (v4.0) for the choice at `wave`, deterministic per (run seed, wave).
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

/**
 * AUTO's Balance pick (GDD v4.0 4.5) on the open offer: the category the team holds least of, ties → Uncommon,
 * then attack > defense > recovery > speed > reward. With 8 held it replaces a Common from the most
 * repeated category. Applies the pick (counts from `wave`) and returns its id, or null.
 */
export function autoPickBuff(run, wave) {
  const offer = run.offer;
  if (!offer?.choices.length) return null;
  const held = heldBuffs(run.buffs).map((b) => getBuff(b.id));
  const count = (cat) => held.filter((b) => b.category === cat).length;
  const rank = (id) => {
    const b = getBuff(id);
    return [count(b.category), b.rarity === 'uncommon' ? 0 : 1, BUFF_CATEGORY_ORDER.indexOf(b.category)];
  };
  const cmp = (a, b) => { const x = rank(a); const y = rank(b); for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
  const pick = [...offer.choices].sort(cmp)[0];
  let replace;
  if (held.length >= BUFF_MAX) {
    const score = (b, i) => [-count(b.category), b.rarity === 'common' ? 0 : 1, i];
    replace = held.map((b, i) => ({ s: score(b, i), i })).sort((a, b) => a.s[0] - b.s[0] || a.s[1] - b.s[1] || a.s[2] - b.s[2])[0].i;
  }
  chooseBuff(run, { buffId: pick, replace }, wave);
  return pick;
}
