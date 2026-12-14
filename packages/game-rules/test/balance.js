// Simulates runs for reference teams and compares with GDD 5.4 targets (no buffs).
// Usage: npm run balance
import { createRun, advanceRun, heroStats, getHeroDef, CLASS_INFO } from '../index.js';

const mk = (heroId, level = 1, plus = 0) => {
  const h = { heroId, level, plus, equip: {} };
  const def = getHeroDef(heroId);
  return { uid: heroId + Math.random(), heroId, class: def.class, row: CLASS_INFO[def.class].row, stats: heroStats(h) };
};

const TEAMS = {
  'Starters (3, Lv1)            target W30-50': () => [mk('rookie_knight'), mk('village_archer'), mk('apprentice_cleric')],
  'Starters (3, Lv20)           target ~W50': () => [mk('rookie_knight', 20), mk('village_archer', 20), mk('apprentice_cleric', 20)],
  'Rare + Epic low (4, Lv20)    target Map 2-3': () => [mk('rookie_knight', 20), mk('village_archer', 20), mk('apprentice_cleric', 20), mk('ember_knight', 15)],
  'Epic+ mid (6, Lv35 +3)       target end of Normal (250)': () => [mk('stone_warden', 35, 3), mk('ember_knight', 35, 3), mk('shadow_fang', 35, 3), mk('frost_ranger', 35, 3), mk('storm_weaver', 35, 3), mk('moon_priestess', 35, 3)],
  'Legendary+ (8, Lv60 +8)      target Nightmare (250+)': () => [mk('abyss_knight', 60, 8), mk('dragon_lancer', 60, 8), mk('eclipse_reaper', 60, 8), mk('sun_paladin', 60, 8), mk('tempest_archer', 60, 8), mk('void_empress', 60, 8), mk('celestial_oracle', 60, 8), mk('phoenix_saint', 60, 8)],
};

for (const [name, build] of Object.entries(TEAMS)) {
  const reached = [];
  let gold = 0;
  for (let seed = 1; seed <= 8; seed += 1) {
    const team = build();
    const run = createRun({ id: 'b', team, startWave: 1, seed, now: 0 });
    advanceRun(run, 5_000_000);
    const last = run.waves.at(-1);
    reached.push(last.wave);
    gold += run.waves.filter((w) => w.cleared).reduce((s, w) => s + w.loot.gold, 0);
  }
  reached.sort((a, b) => a - b);
  console.log(`${name.padEnd(58)} died at waves: ${reached.join(', ')}  | avg gold/run ${Math.round(gold / 8)}`);
}
