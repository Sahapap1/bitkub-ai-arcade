import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '@pwd/shared/utils';
import { PROTOTYPE, OFFLINE_CAP_MS, MAX_STARS } from '@pwd/shared/constants';
import {
  stageInfo, buildStage, simulateBattle, computeHero, createPlayer, startRun, stopRun, collectRun, changeRunSpeed,
  runTickAt, runStatus, summon, starUpgrade, newHero, equipItem, lockItem, salvageItems, setTeam, playerView,
  gainExp, levelCap, battleRewards, generateItem, activeSet, SETS, AFFIXES, affixPool, createRun, advanceRun,
  touchRun, areaUnlocked, stageUnlocked, HERO_CATALOG, getHeroDef, GameError,
} from '../index.js';

const T0 = 1_700_000_000_000;
const fresh = () => createPlayer({ id: 'p1', name: 'Tester', now: T0 });
const unit = (heroId, level = 1, star = 1, items = []) => ({ uid: heroId, ...computeHero({ heroId, level, star, items }) });

test('heroes: 4 rarities, fixed class, passives by rarity, no crit or elements', () => {
  for (const h of HERO_CATALOG) {
    assert.ok(['common', 'uncommon', 'epic', 'legendary'].includes(h.rarity));
    const n = h.passives.length;
    const [min, max] = { common: [1, 1], uncommon: [1, 2], epic: [2, 2], legendary: [3, 3] }[h.rarity];
    assert.ok(n >= min && n <= max, `${h.id} passives`);
    assert.equal(h.element, undefined);
  }
  const s = unit('rookie_knight').stats;
  assert.deepEqual(Object.keys(s).sort(), ['aspd', 'atk', 'def', 'hp', 'matk', 'mdef']);
});

test('stats grow with fixed growth per level and with stars', () => {
  const a = unit('ember_knight', 1).stats;
  const b = unit('ember_knight', 2).stats;
  const c = unit('ember_knight', 3).stats;
  assert.ok(Math.abs((b.hp - a.hp) - (c.hp - b.hp)) <= 1, 'linear fixed growth');
  assert.ok(unit('ember_knight', 1, 2).stats.atk > a.atk, 'star raises stats');
  assert.ok(unit('ember_knight', 1, 2).skill.mult > unit('ember_knight', 1, 1).skill.mult, 'star raises skill power');
  assert.equal(unit('ember_knight', 30).stats.aspd, a.aspd, 'attack speed does not grow with level');
});

test('stage structure: areas, boss stages, a boss returns stronger in the next area', () => {
  assert.equal(stageInfo(1).area.id, 'shadow_forest');
  assert.equal(stageInfo(21).area.id, 'crystal_cave');
  assert.equal(stageInfo(10).boss, 'mid');
  assert.equal(stageInfo(20).boss, 'area');
  assert.equal(stageInfo(30).bossDef.id, 'elder_treant');
  assert.ok(stageInfo(30).returning);
  assert.ok(stageInfo(8).waves < stageInfo(18).waves, 'waves grow with progression');
  const waves = buildStage(20, 1);
  assert.equal(waves.at(-1)[0].kind, 'boss', 'boss in the final wave');
  assert.ok(waves.at(-1).length > 1, 'boss with minions');
  assert.ok(waves.slice(0, -1).flat().every((m) => m.kind === 'normal'));
  const lv = waves[0].map((m) => m.hp / m.hp);
  assert.ok(lv.length);
  assert.ok(areaUnlocked(1, 20) && !areaUnlocked(1, 19));
  assert.ok(stageUnlocked(5, 4) && !stageUnlocked(6, 4));
});

test('combat is deterministic, wave based and has Victory or Defeat', () => {
  const team = [unit('rookie_knight', 5), unit('village_archer', 5), unit('apprentice_cleric', 5)];
  const a = simulateBattle({ team, stage: 2, seed: 9, record: true });
  const b = simulateBattle({ team, stage: 2, seed: 9, record: true });
  assert.deepEqual(a, b);
  assert.equal(a.victory, true);
  assert.equal(a.events.filter((e) => e.type === 'wave').length, stageInfo(2).waves);
  assert.ok(a.events.some((e) => e.type === 'skill'), 'active skills fire on cooldown');
  const lost = simulateBattle({ team, stage: 60, seed: 9 });
  assert.equal(lost.victory, false);
});

test('physical vs magic: every hit carries the fixed damage type of its source', () => {
  const team = [unit('rookie_knight', 8), unit('hedge_mage', 8), unit('apprentice_cleric', 8)];
  const { events } = simulateBattle({ team, stage: 3, seed: 4, record: true });
  const typeOf = { h0: 'physical', h1: 'magic', h2: 'magic' };
  for (const e of events.filter((x) => x.type === 'attack' && typeOf[x.src])) {
    e.hits.filter((h) => !h.heal).forEach((h) => assert.equal(h.type, typeOf[e.src]));
  }
  const monsterHits = events.filter((x) => x.type === 'attack' && x.src.startsWith('w')).flatMap((e) => e.hits.map((h) => h.type));
  assert.ok(monsterHits.includes('physical') || monsterHits.includes('magic'));
});

test('run: victory advances, defeat retries the same stage with no reward', () => {
  const p = fresh();
  startRun(p, { stage: 1 }, { now: T0, seed: 5, runId: 'r' });
  const s = runStatus(p.run, T0 + 20 * 60 * 1000);
  assert.ok(p.run.highestCleared >= 5);
  assert.ok(p.run.pending.victories >= 5);
  assert.ok(p.run.pending.gold > 0);
  assert.ok(s.current.stage >= p.run.highestCleared);
  // after enough time the starters hit a wall and keep retrying
  runStatus(p.run, T0 + 3 * 60 * 60 * 1000);
  assert.ok(p.run.pending.defeats > 0);
  const stuck = p.run.recent.filter((r) => !r.victory);
  assert.ok(stuck.every((r) => r.stage === stuck[0].stage), 'retries stay on one stage');
  assert.ok(stuck.every((r) => r.gold === 0 && r.items === 0), 'defeat gives nothing');
});

test('stop takes effect after the current stage; collect pays rewards and levels', () => {
  const p = fresh();
  startRun(p, { stage: 1 }, { now: T0, seed: 5, runId: 'r' });
  changeRunSpeed(p, 3, T0 + 1000);
  const mid = T0 + 15_000;
  stopRun(p, mid);
  assert.ok(p.run.stopAt >= runTickAt(p.run, mid), 'stop waits for the battle in progress');
  assert.equal(runStatus(p.run, mid).finished, p.run.stopAt === runTickAt(p.run, mid));
  const goldBefore = p.gold;
  const later = T0 + 10 * 60 * 1000;
  const sum = collectRun(p, later);
  assert.equal(sum.ended, true);
  assert.equal(p.run, null);
  assert.equal(p.gold, goldBefore + sum.gold);
  assert.ok(sum.victories >= 1);
  assert.equal(p.highestStage, sum.victories, 'linear progress from stage 1');
  assert.ok(p.heroes.every((h) => h.level > 1), 'all deployed heroes got EXP');
});

test('collect while running keeps the run going', () => {
  const p = fresh();
  startRun(p, { stage: 1 }, { now: T0, seed: 5, runId: 'r' });
  const sum = collectRun(p, T0 + 5 * 60 * 1000);
  assert.equal(sum.ended, false);
  assert.ok(p.run);
  assert.equal(p.run.pending.gold, 0);
  assert.ok(p.gold > PROTOTYPE.STARTING_GOLD);
});

test('offline progress is capped at 8 hours', () => {
  const p = fresh();
  startRun(p, { stage: 1 }, { now: T0, seed: 5, runId: 'r' });
  const back = T0 + 30 * 60 * 60 * 1000; // away 30 h
  touchRun(p.run, back);
  assert.equal(runTickAt(p.run, back), OFFLINE_CAP_MS / PROTOTYPE.TICK_MS);
  assert.equal(runTickAt(p.run, back + 10_000), OFFLINE_CAP_MS / PROTOTYPE.TICK_MS + 100, 'resumes when the player returns');
});

test('EXP: equal to all deployed heroes, stops at the level cap, excess is lost', () => {
  const cap = levelCap('rookie_knight');
  const h = gainExp({ heroId: 'rookie_knight', level: cap - 1, exp: 0 }, 10_000_000);
  assert.equal(h.level, cap);
  assert.equal(h.exp, 0);
  assert.deepEqual(gainExp(h, 500), h);
});

test('rewards: gold/exp grow with stage and area; boss stages drop more', () => {
  const bonus = { goldGain: 0, expGain: 0, dropRate: 0 };
  const r1 = battleRewards({ stage: 1, seed: 1, index: 0, bonus });
  const r19 = battleRewards({ stage: 19, seed: 1, index: 0, bonus });
  const r21 = battleRewards({ stage: 21, seed: 1, index: 0, bonus });
  assert.ok(r19.gold > r1.gold && r21.gold > r19.gold && r21.exp > r19.exp);
  const drops = (stage) => Array.from({ length: 400 }, (_, i) => battleRewards({ stage, seed: 2, index: i, bonus }).items.length).reduce((a, b) => a + b);
  assert.ok(drops(20) > drops(19) * 1.5, 'boss bonus');
  assert.ok(Math.abs(drops(11) - drops(19)) < drops(19) * 0.35, 'same chance inside an area');
  const gold = battleRewards({ stage: 5, seed: 1, index: 0, bonus: { ...bonus, goldGain: 50 } }).gold;
  assert.equal(gold, Math.round(battleRewards({ stage: 5, seed: 1, index: 0, bonus }).gold * 1.5));
});

test('items: affix rules, no duplicate type, slot pools, set pieces', () => {
  const rng = createRng(4);
  for (let i = 0; i < 300; i += 1) {
    const slot = ['weapon', 'armor', 'helmet', 'gloves', 'boots', 'accessory'][i % 6];
    const it = generateItem(rng, { uid: `x${i}`, area: 2, rarity: 'legendary', slot });
    const ids = it.affixes.map((a) => a.id);
    assert.equal(new Set(ids).size, ids.length, 'no duplicate affix');
    ids.forEach((id) => assert.ok(affixPool(slot).includes(id)));
    it.affixes.forEach((a) => assert.ok(a.value >= AFFIXES[a.id].min && a.value <= AFFIXES[a.id].max));
  }
  const set = SETS[0];
  const pieces = ['weapon', 'armor', 'helmet', 'gloves', 'boots', 'accessory'].map((slot, i) => generateItem(rng, { uid: `s${i}`, area: 0, rarity: 'legendary', slot, set }));
  assert.ok(pieces.every((p) => p.affixes[0].id === set.fixedAffix), 'fixed + random affixes');
  assert.equal(activeSet(pieces).id, set.id);
  assert.equal(activeSet(pieces.slice(0, 5)), null, 'no partial bonus');
  const withSet = computeHero({ heroId: 'ember_knight', level: 1, star: 1, items: pieces });
  const without = computeHero({ heroId: 'ember_knight', level: 1, star: 1, items: pieces.slice(0, 5) });
  assert.ok(withSet.mods.lifesteal > without.mods.lifesteal);
});

test('affix stacking is additive across items', () => {
  const mk = (uid, slot, value) => ({ uid, slot, kind: slot === 'weapon' ? 'sword' : slot, rarity: 'common', area: 0, set: null, affixes: [{ id: 'bossDmg', value }] });
  const c = computeHero({ heroId: 'rookie_knight', level: 1, star: 1, items: [mk('a', 'weapon', 10), mk('b', 'accessory', 15), mk('c', 'gloves', 5)] });
  assert.equal(c.mods.bossDmg, 30);
});

test('summon and star upgrade with duplicates (common cannot star up)', () => {
  const p = fresh();
  const res = summon(p, { count: 10 }, createRng(9), T0);
  assert.equal(res.heroes.length, 10);
  assert.equal(p.gold, PROTOTYPE.STARTING_GOLD - PROTOTYPE.SUMMON_COST[10]);
  assert.throws(() => summon(p, { count: 10 }, createRng(9), T0), GameError);

  const legend = newHero('dragon_lancer', T0);
  const dupes = [1, 2, 3, 4].map(() => newHero('dragon_lancer', T0));
  p.heroes.push(legend, ...dupes);
  assert.throws(() => starUpgrade(p, { targetUid: legend.uid, fodderUids: [dupes[0].uid, dupes[1].uid] }), /1 ตัว/);
  starUpgrade(p, { targetUid: legend.uid, fodderUids: [dupes[0].uid] });
  starUpgrade(p, { targetUid: legend.uid, fodderUids: [dupes[1].uid, dupes[2].uid] });
  assert.equal(legend.star, 3);
  assert.equal(MAX_STARS[getHeroDef('dragon_lancer').rarity], 5);
  const common = p.heroes.find((h) => h.heroId === 'rookie_knight');
  const dup = newHero('rookie_knight', T0);
  p.heroes.push(dup);
  assert.throws(() => starUpgrade(p, { targetUid: common.uid, fodderUids: [dup.uid] }), /Common/);
});

test('equipment: single ownership, free swap, lock, bulk salvage', () => {
  const p = fresh();
  const [a, b] = p.heroes;
  const item = generateItem(createRng(1), { uid: 'w1', area: 0, rarity: 'epic', slot: 'weapon' });
  const junk = generateItem(createRng(2), { uid: 'j1', area: 0, rarity: 'common', slot: 'boots' });
  p.items.push(item, junk);
  equipItem(p, { heroUid: a.uid, slot: 'weapon', itemUid: 'w1' });
  equipItem(p, { heroUid: b.uid, slot: 'weapon', itemUid: 'w1' });
  assert.equal(a.equip.weapon, null);
  assert.equal(b.equip.weapon, 'w1');
  assert.throws(() => equipItem(p, { heroUid: a.uid, slot: 'armor', itemUid: 'w1' }), /ช่องนี้/);
  assert.throws(() => salvageItems(p, { itemUids: ['w1'] }), /สวมใส่/);
  lockItem(p, { itemUid: 'j1', locked: true });
  assert.throws(() => salvageItems(p, { itemUids: ['j1'] }), /ล็อก/);
  lockItem(p, { itemUid: 'j1', locked: false });
  const g = p.gold;
  assert.equal(salvageItems(p, { itemUids: ['j1'] }).salvaged, 1);
  assert.ok(p.gold > g);
});

test('heroes in an active run are locked; team cannot change mid-run', () => {
  const p = fresh();
  startRun(p, { stage: 1 }, { now: T0, seed: 1, runId: 'r' });
  p.items.push(generateItem(createRng(1), { uid: 'w1', area: 0, rarity: 'epic', slot: 'weapon' }));
  assert.throws(() => equipItem(p, { heroUid: p.team[0], slot: 'weapon', itemUid: 'w1' }), /Run/);
  assert.throws(() => setTeam(p, [p.team[0]]), /Run/);
  assert.throws(() => startRun(p, { stage: 2 }, { now: T0, seed: 1, runId: 'r2' }));
  const view = playerView(p, T0 + 5000);
  assert.ok(view.heroes.find((h) => h.uid === p.team[0]).locked);
  assert.ok(view.run.current.levels, 'view carries what the browser needs to replay');
});

test('lazy simulation matches a straight replay (server == browser)', () => {
  const team = [{ uid: 'a', heroId: 'rookie_knight', star: 1, level: 3, exp: 0, items: [] }, { uid: 'b', heroId: 'apprentice_cleric', star: 1, level: 3, exp: 0, items: [] }];
  const r1 = createRun({ id: 'x', team, startStage: 1, seed: 11, now: 0 });
  const r2 = createRun({ id: 'x', team, startStage: 1, seed: 11, now: 0 });
  for (let t = 0; t <= 20000; t += 777) advanceRun(r1, t);
  advanceRun(r1, 20000);
  advanceRun(r2, 20000);
  assert.deepEqual(r1.pending, r2.pending);
  assert.deepEqual(r1.next, r2.next);
});
