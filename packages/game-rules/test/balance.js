// Simulates runs for reference teams and compares with GDD 5.6 targets.
// Usage: npm run balance
import { createRun, advanceRun, heroStats, getHeroDef, CLASS_INFO, waveRewards } from '../index.js';

const mk = (heroId, nft, level = 1, plus = 0) => {
  const h = { heroId, nft, level, plus, equip: {} };
  const def = getHeroDef(heroId);
  return { uid: heroId + Math.random(), heroId, class: def.class, row: CLASS_INFO[def.class].row, nft, stats: heroStats(h) };
};

const TEAMS = {
  'Free starters (3, Lv1)       target W30-50': () => [mk('rookie_knight', false), mk('village_archer', false), mk('apprentice_cleric', false)],
  'Free starters (3, Lv20)      target ~W50': () => [mk('rookie_knight', false, 20), mk('village_archer', false, 20), mk('apprentice_cleric', false, 20)],
  'Free + NFT low (4, Lv15)     target Map 2-3': () => [mk('rookie_knight', false, 20), mk('village_archer', false, 20), mk('apprentice_cleric', false, 20), mk('ember_knight', true, 15)],
  'NFT mid (6 rare/epic Lv35+3) target end of Normal (250)': () => [mk('stone_warden', true, 35, 3), mk('ember_knight', true, 35, 3), mk('shadow_fang', true, 35, 3), mk('frost_ranger', true, 35, 3), mk('storm_weaver', true, 35, 3), mk('moon_priestess', true, 35, 3)],
  'NFT high (8 leg/myth Lv60+8) target Nightmare (250+)': () => [mk('abyss_knight', true, 60, 8), mk('dragon_lancer', true, 60, 8), mk('eclipse_reaper', true, 60, 8), mk('sun_paladin', true, 60, 8), mk('tempest_archer', true, 60, 8), mk('void_empress', true, 60, 8), mk('celestial_oracle', true, 60, 8), mk('phoenix_saint', true, 60, 8)],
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
    void waveRewards;
  }
  reached.sort((a, b) => a - b);
  console.log(`${name.padEnd(58)} died at waves: ${reached.join(', ')}  | avg gold/run ${Math.round(gold / 8)}`);
}
