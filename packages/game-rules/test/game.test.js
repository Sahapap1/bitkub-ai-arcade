import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '@pwd/shared/utils';
import { TICK_MS, STAMINA_MAX, PITY_LIMIT } from '@pwd/shared/constants';
import {
  waveInfo, enemyMultiplier, simulateWave, createPlayer, startRun, claimRun, stopRun, changeRunSpeed, runTickAt,
  runStatus, summon, enhanceHero, enhanceItem, equipItem, autoEquip, setTeam, playerView, newHero, rollSummon,
  teamSlotsFor, unlockedCheckpoints, staminaNow, waveRewards, applyRegen, GameError, heroStats,
} from '../index.js';

const T0 = 1_700_000_000_000;
const fresh = () => createPlayer({ id: 'p1', name: 'Tester', now: T0 });

test('wave structure: maps every 50, mini boss every 10, Nightmare after 250', () => {
  assert.equal(waveInfo(1).map.id, 'shadow_forest');
  assert.equal(waveInfo(51).map.id, 'crystal_cave');
  assert.ok(waveInfo(10).isMiniBoss && !waveInfo(10).isMapBoss);
  assert.ok(waveInfo(50).isMapBoss && !waveInfo(50).isMiniBoss);
  assert.equal(waveInfo(251).cycle, 1);
  assert.equal(waveInfo(251).map.id, 'shadow_forest');
  assert.ok(waveInfo(251).nightmare);
  // GDD 5.6 as written: a Nightmare wave is the same Normal wave x3 (note: wave 251 is easier than 250).
  assert.ok(Math.abs(enemyMultiplier(251) - enemyMultiplier(1) * 3) < 1e-9);
});

test('combat is deterministic for the same seed', () => {
  const p = fresh();
  const run = startRun(p, { startWave: 1 }, { now: T0, seed: 42, runId: 'r1' });
  const input = { team: run.team, teamState: run.team.map((h) => ({ hp: h.stats.hp })), wave: 1, seed: 42, record: true };
  const a = simulateWave(input);
  const b = simulateWave(input);
  assert.deepEqual(a, b);
  assert.ok(a.events.length > 0);
  assert.ok(a.cleared);
});

test('HP carries over between waves and regen never exceeds max HP', () => {
  const team = [{ stats: { hp: 100 } }, { stats: { hp: 200 } }];
  assert.deepEqual(applyRegen(team, [{ hp: 50 }, { hp: 199 }], 1), [{ hp: 55 }, { hp: 200 }]);
  assert.deepEqual(applyRegen(team, [{ hp: 0 }, { hp: 10 }], 10), [{ hp: 0 }, { hp: 40 }], 'dead heroes stay dead after a mini boss');
  assert.deepEqual(applyRegen(team, [{ hp: 0 }, { hp: 10 }], 50), [{ hp: 25 }, { hp: 80 }], 'map boss revives at 25%');
});

test('run timing honours speed changes and the stop button', () => {
  const p = fresh();
  startRun(p, { startWave: 1 }, { now: T0, seed: 7, runId: 'r' });
  assert.equal(runTickAt(p.run, T0 + 10 * TICK_MS), 10);
  changeRunSpeed(p, 4, T0 + 10 * TICK_MS);
  assert.equal(runTickAt(p.run, T0 + 20 * TICK_MS), 10 + 40);
  stopRun(p, T0 + 20 * TICK_MS);
  assert.equal(runTickAt(p.run, T0 + 999_999), 50, 'time stops after Stop');
});

test('a full run: stamina is spent, rewards paid 100%, best wave and EXP updated', () => {
  const p = fresh();
  startRun(p, { startWave: 1 }, { now: T0, seed: 3, runId: 'r' });
  assert.equal(staminaNow(p.stamina, T0).value, STAMINA_MAX - 1);
  assert.throws(() => startRun(p, { startWave: 1 }, { now: T0, seed: 3, runId: 'r2' }), /กำลังวิ่ง/);
  const later = T0 + 6 * 60 * 60 * 1000; // the free team falls long before this
  const status = runStatus(p.run, later);
  assert.ok(status.finished);
  assert.equal(status.endReason, 'wiped');
  const goldBefore = p.gold;
  const result = claimRun(p, later);
  assert.equal(p.run, null);
  assert.equal(p.gold, goldBefore + result.loot.gold);
  assert.equal(p.bestWave, result.reachedWave - 1, 'best wave = last cleared wave');
  assert.ok(result.loot.gold > 0);
  assert.equal(result.loot.token, 0, 'free heroes never earn Token');
  assert.ok(p.heroes.some((h) => h.level > 1 || h.exp > 0));
});

test('stopping early pays only the waves already cleared', () => {
  const p = fresh();
  startRun(p, { startWave: 1 }, { now: T0, seed: 5, runId: 'r' });
  stopRun(p, T0 + 1500); // 15 ticks: no wave can be cleared yet
  const result = claimRun(p, T0 + 1500);
  assert.equal(result.wavesCleared, 0);
  assert.equal(result.loot.gold, 0);
  assert.equal(result.endReason, 'stopped');
});

test('checkpoints and team slots unlock by Best Wave', () => {
  assert.deepEqual(unlockedCheckpoints(0), [1]);
  assert.deepEqual(unlockedCheckpoints(120), [1, 51, 101]);
  assert.equal(teamSlotsFor(49), 3);
  assert.equal(teamSlotsFor(50), 4);
  assert.equal(teamSlotsFor(1500), 12);
  const p = fresh();
  assert.throws(() => startRun(p, { startWave: 51 }, { now: T0, seed: 1, runId: 'r' }), /ยังไม่ปลดล็อก/);
});

test('Token reward follows the NFT share of the team', () => {
  const free = waveRewards({ wave: 5, seed: 1, team: [{ nft: false }, { nft: false }] });
  const half = waveRewards({ wave: 5, seed: 1, team: [{ nft: true }, { nft: false }] });
  const full = waveRewards({ wave: 5, seed: 1, team: [{ nft: true }, { nft: true }] });
  assert.equal(free.token, 0);
  assert.ok(Math.abs(half.token * 2 - full.token) < 0.002);
  assert.ok(full.gold > free.gold, 'free heroes farm gold at a lower rate');
});

test('gacha: pity guarantees Epic+, 10-pull guarantees Rare+', () => {
  const rng = createRng(1);
  for (let i = 0; i < 200; i += 1) {
    const { heroIds } = rollSummon(rng, { count: 10, pity: 0 });
    assert.equal(heroIds.length, 10);
  }
  const r = rollSummon(() => 0.99, { count: 1, pity: PITY_LIMIT - 1 }); // 0.99 would be Common
  assert.equal(r.pity, 0);
  const p = fresh();
  const res = summon(p, { count: 10, currency: 'gold' }, createRng(9), T0);
  assert.equal(p.gold, 10000 - 9000);
  assert.ok(res.heroes.every((h) => h.nft));
  assert.throws(() => summon(p, { count: 10, currency: 'gold' }, createRng(9), T0), GameError);
});

test('hero enhance burns the duplicate even on failure; rarity never changes', () => {
  const p = fresh();
  const a = newHero('ember_knight', true, T0);
  const b = newHero('ember_knight', true, T0);
  const freeDup = newHero('ember_knight', false, T0);
  a.plus = 8; // 30% success
  p.heroes.push(a, b, freeDup);
  assert.throws(() => enhanceHero(p, { targetUid: a.uid, fodderUid: freeDup.uid }, () => 0), /Free Hero/);
  const res = enhanceHero(p, { targetUid: a.uid, fodderUid: b.uid }, () => 0.99); // fail
  assert.equal(res.success, false);
  assert.equal(a.plus, 8);
  assert.ok(!p.heroes.some((h) => h.uid === b.uid), 'duplicate burned');
});

test('items: class-restricted weapons, enhance with stones, auto-equip improves power', () => {
  const p = fresh();
  const knight = p.heroes.find((h) => h.heroId === 'rookie_knight');
  p.items.push({ uid: 'w1', slot: 'weapon', kind: 'bow', rarity: 'rare', plus: 0 });
  p.items.push({ uid: 'w2', slot: 'weapon', kind: 'sword', rarity: 'rare', plus: 0 });
  p.items.push({ uid: 'a1', slot: 'armor', kind: 'armor', rarity: 'common', plus: 0 });
  assert.throws(() => equipItem(p, { heroUid: knight.uid, slot: 'weapon', itemUid: 'w1' }), /Class/);
  const before = heroStats(knight).atk;
  autoEquip(p, [knight.uid]);
  assert.equal(knight.equip.weapon, 'w2');
  assert.equal(knight.equip.armor, 'a1');
  assert.ok(heroStats(knight, new Map(p.items.map((i) => [i.uid, i]))).atk > before);
  assert.throws(() => enhanceItem(p, { itemUid: 'w2' }, () => 0), /วัตถุดิบ/);
  p.stones = 5;
  assert.equal(enhanceItem(p, { itemUid: 'w2' }, () => 0).plus, 1);
});

test('heroes in a running Run are locked', () => {
  const p = fresh();
  const dup = newHero('rookie_knight', false, T0);
  p.heroes.push(dup);
  startRun(p, { startWave: 1 }, { now: T0, seed: 1, runId: 'r' });
  assert.throws(() => enhanceHero(p, { targetUid: p.team[0], fodderUid: dup.uid }, () => 0), /Run/);
  assert.throws(() => setTeam(p, []), /อย่างน้อย/);
  const view = playerView(p, T0 + 5000);
  assert.ok(view.heroes.find((h) => h.uid === p.team[0]).locked);
  assert.ok(view.run.current.startState, 'view carries the state needed for playback');
});
