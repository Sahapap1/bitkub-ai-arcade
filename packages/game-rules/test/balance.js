// Simulates Runs (Stage 1 → 10) for reference teams and compares with the GDD v5.0 5.5 targets.
// Usage: npm run balance
import { ITEM_SLOTS, WEAPONS_BY_CLASS } from '@pwd/shared/constants';
import { createRun, advanceRun, heroStats, getHeroDef, CLASS_INFO } from '../index.js';

/** A hero with all 5 slots filled by items of one rarity / plus (or none). */
const mk = (heroId, level = 1, plus = 0, gear = null) => {
  const def = getHeroDef(heroId);
  const items = new Map();
  const equip = {};
  if (gear) {
    for (const slot of ITEM_SLOTS) {
      const uid = `${heroId}-${slot}`;
      items.set(uid, { uid, slot, kind: slot === 'weapon' ? WEAPONS_BY_CLASS[def.class][0] : slot, rarity: gear.rarity, plus: gear.plus });
      equip[slot] = uid;
    }
  }
  return { uid: heroId + Math.random(), heroId, class: def.class, row: CLASS_INFO[def.class].row, stats: heroStats({ heroId, level, plus, equip }, items) };
};

const START = ['rookie_knight', 'hedge_mage', 'apprentice_cleric'];
const RARE6 = ['stone_warden', 'ember_knight', 'shadow_fang', 'frost_ranger', 'storm_weaver', 'moon_priestess'];
const EPIC8 = ['stone_warden', 'sun_paladin', 'venom_stalker', 'storm_weaver', 'dragon_lancer', 'tempest_archer', 'celestial_oracle', 'abyss_knight'];
const LEG8 = ['abyss_knight', 'dragon_lancer', 'eclipse_reaper', 'sun_paladin', 'tempest_archer', 'void_empress', 'celestial_oracle', 'phoenix_saint'];

const CASES = [
  ['Starters Lv1, no gear', 'Normal: Stage 1-5', false, () => START.map((h) => mk(h))],
  ['Starters Lv20, Uncommon gear +3', 'Normal: Stage 8-10', false, () => START.map((h) => mk(h, 20, 0, { rarity: 'uncommon', plus: 3 }))],
  ['4 heroes Lv30 +2, Rare gear +5', 'Normal: clear Stage 10', false, () => [...START, 'ember_knight'].map((h) => mk(h, 30, 2, { rarity: 'rare', plus: 5 }))],
  ['Rare/Epic 6 Lv40 +3, Rare gear +6', 'Nightmare: fail early', true, () => RARE6.map((h) => mk(h, 40, 3, { rarity: 'rare', plus: 6 }))],
  ['Epic+Leg 8 Lv55 +6, Epic gear +6', 'Nightmare: Stage 8-10', true, () => EPIC8.map((h) => mk(h, 55, 6, { rarity: 'epic', plus: 6 }))],
  ['Leg/Mythic 8 Lv60 +8, Legendary gear +8', 'Nightmare: clear Stage 10', true, () => LEG8.map((h) => mk(h, 60, 8, { rarity: 'legendary', plus: 8 }))],
];

for (const [name, target, nightmare, build] of CASES) {
  const reached = [];
  let gold = 0;
  let exp = 0;
  for (let seed = 1; seed <= 8; seed += 1) {
    const run = createRun({ id: 'b', team: build(), mapIndex: 0, nightmare, seed, now: 0 });
    advanceRun(run, 5_000_000);
    reached.push(run.endReason === 'cleared' ? '10✓' : String(run.endWave));
    gold += run.waves.filter((w) => w.cleared).reduce((s, w) => s + w.loot.gold, 0);
    exp += run.waves.filter((w) => w.cleared).reduce((s, w) => s + w.loot.exp, 0);
  }
  console.log(`${name.padEnd(42)} ${(nightmare ? 'NM ' : 'N  ')}${target.padEnd(28)} reached: ${reached.join(', ')}  | Map 1 gold/run ${Math.round(gold / 8)}`);
}
