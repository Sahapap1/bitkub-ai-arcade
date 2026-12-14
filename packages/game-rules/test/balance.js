// Prototype balance check: simulates progression runs and prints how far teams get.
// The GDD has no numeric targets yet; this is for tuning the PROTOTYPE values.
// Usage: npm run balance
import { createRun, advanceRun, runTickAt, simulateBattle, computeHero } from '../index.js';

const HOUR_TICKS = 36000;
const mk = (heroId, level = 1, star = 1) => ({ uid: heroId + Math.random(), heroId, star, level, exp: 0, items: [] });

function progress(name, team, hours) {
  const run = createRun({ id: 'b', team, startStage: 1, seed: 7, now: 0 });
  const out = [];
  for (const h of hours) {
    advanceRun(run, h * HOUR_TICKS);
    out.push(`${h}h: stage ${run.highestCleared} (Lv ${run.credited.levels.map((l) => l.level).join('/')}, ${run.pending.victories}W ${run.pending.defeats}L, ${run.pending.gold} gold, ${run.pending.items.length} items)`);
  }
  console.log(`\n${name}\n  ${out.join('\n  ')}`);
}

function wall(name, build) {
  // Highest stage a fixed team can clear (first try with 3 attempts), stage by stage.
  let stage = 1;
  for (; stage <= 100; stage += 1) {
    const units = build().map((h) => ({ uid: h.uid, ...computeHero(h) }));
    const won = [0, 1, 2].some((a) => simulateBattle({ team: units, stage, seed: 3, attempt: a }).victory);
    if (!won) break;
  }
  console.log(`${name.padEnd(46)} wall at stage ${stage}`);
}

console.log('--- Fixed teams (no gear) ---');
wall('Starters Lv1', () => [mk('rookie_knight'), mk('village_archer'), mk('apprentice_cleric')]);
wall('Starters Lv10', () => [mk('rookie_knight', 10), mk('village_archer', 10), mk('apprentice_cleric', 10)]);
wall('Starters Lv20 (Common cap)', () => [mk('rookie_knight', 20), mk('village_archer', 20), mk('apprentice_cleric', 20)]);
wall('5 mixed Lv25 (C/U/E)', () => [mk('iron_squire', 25, 2), mk('ember_knight', 25), mk('forest_ranger', 25, 2), mk('storm_weaver', 25), mk('moon_priestess', 25)]);
wall('8 Epic Lv45 3★', () => ['stone_warden', 'ember_knight', 'shadow_fang', 'frost_ranger', 'storm_weaver', 'moon_priestess', 'ember_knight', 'storm_weaver'].map((id) => mk(id, 45, 3)));
wall('12 Legendary Lv60 5★', () => ['abyss_knight', 'dragon_lancer', 'eclipse_reaper', 'void_empress', 'celestial_oracle', 'dragon_lancer', 'abyss_knight', 'void_empress', 'eclipse_reaper', 'celestial_oracle', 'dragon_lancer', 'void_empress'].map((id) => mk(id, 60, 5)));

console.log('\n--- Idle progression from Stage 1 (speed x1, no new gear equipped) ---');
progress('Starters from Lv1', [mk('rookie_knight'), mk('village_archer'), mk('apprentice_cleric')], [0.25, 1, 2, 4, 8]);
