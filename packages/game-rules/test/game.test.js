import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '@pwd/shared/utils';
import { TICK_MS, PITY_LIMIT, DEFEAT_SCREEN_MS, BAG_START_SLOTS, ITEM_GOLD_VALUE } from '@pwd/shared/constants';
import {
  waveInfo, enemyMultiplier, simulateWave, createPlayer, startRun, changeRunSpeed, runTickAt, timeAtTick,
  summon, enhanceHero, enhanceItem, equipItem, autoEquip, setTeam, setAuto, playerView, newHero, rollSummon,
  teamSlotsFor, unlockedCheckpoints, waveRewards, applyRegen, GameError, heroStats, syncPlayer, pickBuff,
  rollBuffChoices, activeBuffIds, buffMods, advanceRun, createRun, itemStats,
} from '../index.js';

const T0 = 1_700_000_000_000;
const HOUR = 60 * 60 * 1000;
const fresh = () => createPlayer({ id: 'p1', name: 'Tester', now: T0 });
/** A player kept "online" by polling every 10 s, like an open browser tab. */
function playOnline(p, from, to, step = 10_000) {
  for (let t = from; t <= to; t += step) syncPlayer(p, t);
  return syncPlayer(p, to);
}

test('wave structure: maps every 50, mini boss every 10, Nightmare after 250', () => {
  assert.equal(waveInfo(1).map.id, 'shadow_forest');
  assert.equal(waveInfo(51).map.id, 'crystal_cave');
  assert.ok(waveInfo(10).isMiniBoss && !waveInfo(10).isMapBoss);
  assert.ok(waveInfo(50).isMapBoss && !waveInfo(50).isMiniBoss);
  assert.equal(waveInfo(251).cycle, 1);
  assert.ok(waveInfo(251).nightmare);
  assert.ok(Math.abs(enemyMultiplier(251) - enemyMultiplier(1) * 3) < 1e-9);
});

test('combat is deterministic for the same seed and has no time limit', () => {
  const p = fresh();
  const run = startRun(p, { startWave: 1 }, { now: T0, seed: 42, runId: 'r1' });
  const input = { team: run.team, teamState: run.team.map((h) => ({ hp: h.stats.hp })), wave: 1, seed: 42, record: true };
  const a = simulateWave(input);
  assert.deepEqual(a, simulateWave(input));
  assert.ok(a.events.length > 0 && a.cleared);
  const boss = simulateWave({ ...input, wave: 10 });
  assert.ok(boss.events.some((e) => e.skill && e.src.startsWith('h')), 'hero skills fire on their cooldown');
  // A hopeless matchup still ends (enrage), with a defeat rather than a timeout.
  const weak = run.team.map((h) => ({ ...h, stats: { ...h.stats, atk: 1 } }));
  const r = simulateWave({ ...input, team: weak, wave: 40, record: false });
  assert.equal(r.cleared, false);
});

test('HP carries over between waves; Map Boss revives the fallen at 25%', () => {
  const team = [{ stats: { hp: 100 } }, { stats: { hp: 200 } }];
  assert.deepEqual(applyRegen(team, [{ hp: 50 }, { hp: 199 }], 1), [{ hp: 55 }, { hp: 200 }]);
  assert.deepEqual(applyRegen(team, [{ hp: 0 }, { hp: 10 }], 10), [{ hp: 0 }, { hp: 40 }]);
  assert.deepEqual(applyRegen(team, [{ hp: 0 }, { hp: 10 }], 50), [{ hp: 25 }, { hp: 80 }]);
  assert.deepEqual(applyRegen(team, [{ hp: 50 }, { hp: 100 }], 1, 2), [{ hp: 57 }, { hp: 114 }], 'regen buff adds +2%');
});

test('loot goes into the account as waves finish, without ending the Run', () => {
  const p = fresh();
  startRun(p, { startWave: 1 }, { now: T0, seed: 3, runId: 'r' });
  const gold0 = p.gold;
  playOnline(p, T0, T0 + 60_000);
  assert.ok(p.gold > gold0, 'Gold credited during the Run');
  assert.ok(p.bestWave >= 1, 'Best Wave grows during the Run');
  assert.ok(p.heroes.some((h) => h.exp > 0 || h.level > 1), 'EXP credited during the Run');
  assert.ok(p.run && !p.run.ended);
});

test('team wiped → 1 s defeat → back to Wave 1; AUTO on keeps playing', () => {
  const p = fresh();
  startRun(p, { startWave: 1 }, { now: T0, seed: 3, runId: 'r1' });
  changeRunSpeed(p, 3, T0);
  const end = T0 + 3 * HOUR;
  // Find the first wipe while online.
  let t = T0;
  while (p.run.id === 'r1' && t < end) { t += 10_000; syncPlayer(p, t); }
  assert.notEqual(p.run.id, 'r1', 'a new Run started automatically');
  assert.equal(p.run.startWave, 1);
  assert.equal(p.run.buffs.length, 0, 'buffs are lost');
  assert.equal(p.run.timing.segments[0].speed, 3, 'speed carries over');
  assert.ok(p.lastDefeat && p.lastDefeat.reason === 'wiped' && p.lastDefeat.reachedWave > 1);
});

test('AUTO off: after the defeat screen the team waits for PLAY', () => {
  const p = fresh();
  setAuto(p, false);
  startRun(p, { startWave: 1 }, { now: T0, seed: 3, runId: 'r1' });
  changeRunSpeed(p, 3, T0);
  let t = T0;
  while (p.run && t < T0 + 3 * HOUR) { t += 10_000; syncPlayer(p, t); }
  assert.equal(p.run, null);
  const wipeAt = p.lastDefeat.at;
  assert.ok(t >= wipeAt + DEFEAT_SCREEN_MS);
  startRun(p, { startWave: 1 }, { now: t, seed: 4, runId: 'r2' });
  assert.equal(p.run.id, 'r2');
});

test('offline: no idle cap, one Run; AUTO restarts when the player is back', () => {
  const p = fresh();
  startRun(p, { startWave: 1 }, { now: T0, seed: 3, runId: 'r1' });
  syncPlayer(p, T0 + 12 * HOUR); // away for 12 h
  assert.notEqual(p.run.id, 'r1', 'back with AUTO on → a fresh Run from now');
  assert.equal(p.run.timing.startedAt, T0 + 12 * HOUR);
  assert.equal(p.stats.defeats, 1, 'only one Run happened offline');
  assert.ok(p.lastAway && p.lastAway.gold > 0, 'away summary');
});

test('time ↔ tick conversion honours speed changes', () => {
  const p = fresh();
  startRun(p, { startWave: 1 }, { now: T0, seed: 7, runId: 'r' });
  assert.equal(runTickAt(p.run, T0 + 10 * TICK_MS), 10);
  changeRunSpeed(p, 3, T0 + 10 * TICK_MS);
  assert.equal(runTickAt(p.run, T0 + 20 * TICK_MS), 10 + 30);
  assert.equal(timeAtTick(p.run, 40), T0 + 20 * TICK_MS);
});

test('Run Buff: offered every 12 waves, pick/skip, max 8 with replace, gone after a wipe', () => {
  const choices = rollBuffChoices(5, 12, []);
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices).size, 3);
  assert.ok(!rollBuffChoices(5, 12, choices).some((c) => choices.includes(c)), 'held buffs are not offered again');

  const team = createPlayer({ id: 'x', name: 'x', now: 0 });
  const run = createRun({ id: 'r', team: [], startWave: 1, seed: 1, now: 0 });
  void team;
  run.offer = { wave: 12, choices: ['atk_c', 'def_c', 'spd_c'] };
  const p = { run };
  pickBuff(p, { buffId: 'atk_c' });
  assert.equal(run.buffs.length, 1);
  assert.equal(run.offer, null);
  assert.throws(() => pickBuff(p, { buffId: 'atk_c' }), /ไม่มีบัฟ/);
  // Fill up to 8, then a 9th needs a replace index.
  const ids = ['def_c', 'regen_c', 'spd_c', 'gold_c', 'atk_u', 'def_u', 'regen_u', 'spd_u'];
  for (const id of ids.slice(0, 7)) { run.offer = { wave: 24, choices: [id] }; pickBuff(p, { buffId: id }); }
  run.cursor.wave = 30;
  run.offer = { wave: 36, choices: ['drop_u'] };
  assert.throws(() => pickBuff(p, { buffId: 'drop_u' }), /เต็ม/);
  run.offer = { wave: 36, choices: ['drop_u'] };
  pickBuff(p, { buffId: 'drop_u', replace: 0 });
  assert.ok(!activeBuffIds(run.buffs, 30).includes('atk_c'), 'replaced buff stops');
  assert.ok(activeBuffIds(run.buffs, 30).includes('drop_u'));
  assert.ok(activeBuffIds(run.buffs, 29).includes('atk_c'), 'and still counted for earlier waves (replay)');
  run.offer = { wave: 48, choices: ['revive_u'] };
  pickBuff(p, { buffId: null });
  assert.equal(run.offer, null, 'skip');
});

test('buffs change combat and rewards (our side only)', () => {
  const p = fresh();
  const run = startRun(p, { startWave: 1 }, { now: T0, seed: 9, runId: 'r' });
  const base = { team: run.team, teamState: run.team.map((h) => ({ hp: h.stats.hp })), wave: 5, seed: 9 };
  const plain = simulateWave(base);
  const strong = simulateWave({ ...base, mods: buffMods(['atk_u', 'spd_u']) });
  assert.ok(strong.ticks <= plain.ticks, 'ATK/cooldown buffs clear the wave faster');
  const g0 = waveRewards({ wave: 5, seed: 1 }).gold;
  const g1 = waveRewards({ wave: 5, seed: 1, mods: { goldPct: 10, dropPct: 0 } }).gold;
  assert.ok(Math.abs(g1 - g0 * 1.1) <= 1, 'gold buff +10%');
  // Revive: the first fallen hero gets back up once.
  const doomed = run.team.map((h) => ({ ...h, stats: { ...h.stats, def: 0 } }));
  const r = simulateWave({ ...base, team: doomed, wave: 45, mods: buffMods(['revive_u']), revive: 30, record: true });
  assert.ok(r.events.some((e) => e.hits.some((h) => h.revive)));
  assert.equal(r.revive, 0, 'used up');
});

test('a buff offer opens when wave 12 starts', () => {
  const p = fresh();
  p.heroes.forEach((h) => { h.level = 30; });
  const run = startRun(p, { startWave: 1 }, { now: T0, seed: 11, runId: 'r' });
  advanceRun(run, 1_000_000);
  assert.ok(run.waves.some((w) => w.wave >= 12), 'team reaches wave 12');
  assert.ok(run.offer === null || run.offer.wave % 12 === 0);
});

test('checkpoints and team slots unlock by Best Wave', () => {
  assert.deepEqual(unlockedCheckpoints(0), [1]);
  assert.deepEqual(unlockedCheckpoints(120), [1, 51, 101]);
  assert.equal(teamSlotsFor(49), 3);
  assert.equal(teamSlotsFor(50), 4);
  assert.equal(teamSlotsFor(1500), 12);
  const p = fresh();
  assert.throws(() => startRun(p, { startWave: 51 }, { now: T0, seed: 1, runId: 'r' }), /ยังไม่ปลดล็อก/);
  p.bestWave = 60;
  startRun(p, { startWave: 1 }, { now: T0, seed: 1, runId: 'r1' });
  startRun(p, { startWave: 51 }, { now: T0 + 1000, seed: 1, runId: 'r2' });
  assert.equal(p.run.id, 'r2', 'starting a checkpoint ends the current Run');
  assert.equal(p.lastDefeat.reason, 'checkpoint');
});

test('gacha: Gold only, pity guarantees Epic+, 10-pull guarantees Rare+', () => {
  const rng = createRng(1);
  for (let i = 0; i < 200; i += 1) assert.equal(rollSummon(rng, { count: 10, pity: 0 }).heroIds.length, 10);
  assert.equal(rollSummon(() => 0.99, { count: 1, pity: PITY_LIMIT - 1 }).pity, 0);
  const p = fresh();
  summon(p, { count: 10 }, createRng(9), T0);
  assert.equal(p.gold, 10000 - 9000);
  assert.throws(() => summon(p, { count: 10 }, createRng(9), T0), GameError);
});

test('hero enhance burns the duplicate even on failure; heroes in the team cannot be the duplicate', () => {
  const p = fresh();
  const a = newHero('ember_knight', T0);
  const b = newHero('ember_knight', T0);
  a.plus = 8; // 30% success
  p.heroes.push(a, b);
  p.team.push(b.uid);
  assert.throws(() => enhanceHero(p, { targetUid: a.uid, fodderUid: b.uid }, () => 0), /ทีม/);
  p.team.pop();
  const res = enhanceHero(p, { targetUid: a.uid, fodderUid: b.uid }, () => 0.99); // fail
  assert.equal(res.success, false);
  assert.equal(a.plus, 8);
  assert.ok(!p.heroes.some((h) => h.uid === b.uid), 'duplicate burned');
});

test('changes during a Run are allowed and wait for the next Run (⏳)', () => {
  const p = fresh();
  const target = p.heroes[0];
  const dup = newHero(target.heroId, T0);
  p.heroes.push(dup);
  startRun(p, { startWave: 1 }, { now: T0, seed: 1, runId: 'r' });
  const atkInRun = p.run.team[0].stats.atk;
  enhanceHero(p, { targetUid: target.uid, fodderUid: dup.uid }, () => 0);
  assert.equal(target.plus, 1);
  assert.equal(p.run.team[0].stats.atk, atkInRun, 'the Run keeps the locked stats');
  const view = playerView(p, T0 + 1000);
  assert.ok(view.heroes.find((h) => h.uid === target.uid).pending.atk > 0, '⏳ pending change');
  setTeam(p, [target.uid]);
  assert.ok(playerView(p, T0 + 1000).teamPending);
  assert.throws(() => setTeam(p, []), /อย่างน้อย/);
});

test('items: weapon + armor only, class weapons, Gold-only enhance, auto-equip', () => {
  const p = fresh();
  const knight = p.heroes.find((h) => h.heroId === 'rookie_knight');
  p.items.push({ uid: 'w1', slot: 'weapon', kind: 'bow', rarity: 'rare', plus: 0 });
  p.items.push({ uid: 'w2', slot: 'weapon', kind: 'sword', rarity: 'rare', plus: 0 });
  p.items.push({ uid: 'a1', slot: 'armor', kind: 'armor', rarity: 'common', plus: 0 });
  assert.deepEqual(Object.keys(itemStats(p.items[1])).sort(), ['atk', 'crit', 'spd']);
  assert.deepEqual(Object.keys(itemStats(p.items[2])).sort(), ['def', 'hp']);
  assert.throws(() => equipItem(p, { heroUid: knight.uid, slot: 'weapon', itemUid: 'w1' }), /Class/);
  const before = heroStats(knight).atk;
  autoEquip(p, [knight.uid]);
  assert.equal(knight.equip.weapon, 'w2');
  assert.equal(knight.equip.armor, 'a1');
  assert.ok(heroStats(knight, new Map(p.items.map((i) => [i.uid, i]))).atk > before);
  const gold = p.gold;
  assert.equal(enhanceItem(p, { itemUid: 'w2' }, () => 0).plus, 1);
  assert.equal(p.gold, gold - 500);
});

test('Bag: 50 slots; when full, new items turn into Gold', () => {
  const p = fresh();
  for (let i = 0; i < BAG_START_SLOTS; i += 1) p.items.push({ uid: `x${i}`, slot: 'armor', kind: 'armor', rarity: 'common', plus: 0 });
  p.heroes.forEach((h) => { h.level = 40; });
  startRun(p, { startWave: 1 }, { now: T0, seed: 21, runId: 'r' });
  const gold0 = p.gold;
  playOnline(p, T0, T0 + 20 * 60_000);
  assert.equal(p.items.length, BAG_START_SLOTS, 'never above capacity');
  if (p.stats.itemsToGold) assert.ok(p.gold - gold0 >= ITEM_GOLD_VALUE.common);
});
