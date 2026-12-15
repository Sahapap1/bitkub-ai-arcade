import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '@pwd/shared/utils';
import {
  TICK_MS, DEATH_WAIT_MS, PITY_LIMIT, BAG_START_SLOTS, ITEM_GOLD_VALUE, SUMMON_RATES, GAME_SPEED, RUN_RESTART_MS, HEARTBEAT_TIMEOUT_MS,
  RARITIES,
} from '@pwd/shared/constants';
import {
  stageInfo, enemyMultiplier, buildStage, simulateWave, createPlayer, startRun, runTickAt, timeAtTick,
  summon, enhanceHero, enhanceItem, equipItem, autoEquip, setTeam, playerView, newHero, rollSummon,
  nextTeamSlot, buyTeamSlot, stageRewards, applyRegen, GameError, heroStats, syncPlayer, itemStats,
  pausePlayerRun, resumePlayerRun, resurrectionCharges, RANGE, nightmareOpen, advanceRun, createRun, MAPS,
  sellHeroForGold, sellItemForGold, redeemCoupon, grantPaidSummon, STARTER_HEROES, SAVE_VERSION, getHeroDef,
} from '../index.js';

const T0 = 1_700_000_000_000;
const HOUR = 60 * 60 * 1000;
// New players own no heroes (they summon with coupons); most rule tests want a ready team, so give one here.
const fresh = () => {
  const p = createPlayer({ id: 'p1', name: 'Tester', now: T0 });
  p.heroes = STARTER_HEROES.map((heroId) => ({ ...newHero(heroId, T0), isNew: false }));
  p.team = p.heroes.map((h) => h.uid);
  return p;
};
const N = { mapIndex: 0, nightmare: false };
/** A player with the page open: a heartbeat every 4 s. */
function playOnline(p, from, to, step = 4_000) {
  for (let t = from; t <= to; t += step) syncPlayer(p, t);
  return syncPlayer(p, to);
}
const strong = (p) => p.heroes.forEach((h) => { h.level = 40; h.plus = 5; });

test('stages: 10 per map, Stage 8 Mini-Boss, Stage 10 Map Boss; Normal is equally hard on every map', () => {
  assert.ok(stageInfo(N, 8).isMiniBoss && !stageInfo(N, 8).isMapBoss);
  assert.ok(stageInfo(N, 10).isMapBoss);
  assert.equal(stageInfo({ mapIndex: 3 }, 1).map.id, 'ice_castle');
  for (let m = 1; m < 5; m += 1) assert.equal(enemyMultiplier({ mapIndex: m }, 6), enemyMultiplier(N, 6));
  assert.ok(enemyMultiplier({ mapIndex: 0, nightmare: true }, 1) > enemyMultiplier(N, 10) * 3, 'Nightmare is much harder');
  assert.equal(buildStage(N, 10, 1)[0].kind, 'boss');
  assert.equal(buildStage(N, 8, 1)[0].kind, 'mini');
});

test('combat is deterministic and has no time limit', () => {
  const p = fresh();
  const run = startRun(p, N, { now: T0, seed: 42, runId: 'r1' });
  const input = { team: run.team, teamState: run.team.map((h) => ({ hp: h.stats.hp })), ctx: N, stage: 1, seed: 42, record: true };
  const a = simulateWave(input);
  assert.deepEqual(a, simulateWave(input));
  assert.ok(a.events.length > 0 && a.cleared);
  const weak = run.team.map((h) => ({ ...h, stats: { ...h.stats, atk: 1 } }));
  assert.equal(simulateWave({ ...input, team: weak, stage: 10, record: false }).cleared, false);
});

test('HP: +5% per stage, +15% after the Mini-Boss; the fallen stay down', () => {
  const team = [{ stats: { hp: 100 } }, { stats: { hp: 200 } }];
  assert.deepEqual(applyRegen(team, [{ hp: 50 }, { hp: 199 }], N, 1), [{ hp: 55 }, { hp: 200 }]);
  assert.deepEqual(applyRegen(team, [{ hp: 0 }, { hp: 10 }], N, 8), [{ hp: 0 }, { hp: 40 }]);
});

test('Run loop: Stage 10 cleared or a wipe → summary → Stage 1 again on the same map, full HP', () => {
  const p = fresh();
  strong(p);
  startRun(p, { mapIndex: 2 }, { now: T0, seed: 3, runId: 'r1' });
  let t = T0;
  let endedAt = null;
  while (p.run.id === 'r1' && t < T0 + HOUR) {
    t += 4_000;
    syncPlayer(p, t);
    if (p.run.id === 'r1' && p.run.ended) endedAt ??= timeAtTick(p.run, p.run.endTick);
  }
  assert.notEqual(p.run.id, 'r1');
  assert.equal(p.lastSummary.reason, 'cleared');
  assert.equal(p.lastSummary.stage, 10);
  assert.equal(p.run.mapIndex, 2, 'same map');
  assert.equal(p.run.waves[0]?.wave ?? p.run.cursor.wave, 1, 'Stage 1');
  assert.equal(p.run.timing.startedAt, p.lastSummary.at + RUN_RESTART_MS);
  // GDD v5.3 4.1: the summary waits for the boss's Death animation.
  if (endedAt !== null) assert.equal(p.lastSummary.at, endedAt + DEATH_WAIT_MS);
  assert.ok(p.run.cursor.state.every((s, i) => s.hp === p.run.team[i].stats.hp), 'full HP');
  assert.ok(p.cleared.lost_desert.normal && nightmareOpen(p, 2) && !nightmareOpen(p, 0), 'Nightmare opens on that map only');
  // A weak team wipes and starts over too.
  const q = fresh();
  startRun(q, N, { now: T0, seed: 3, runId: 'w1' });
  t = T0;
  while (q.run.id === 'w1' && t < T0 + HOUR) { t += 4_000; syncPlayer(q, t); }
  assert.equal(q.lastSummary.reason, 'wiped');
  assert.ok(q.lastSummary.stage < 10 && q.lastSummary.gold > 0);
  assert.equal(q.run.waves[0]?.wave ?? q.run.cursor.wave, 1);
});

test('switching map is free and instant, always Stage 1; Nightmare needs that map cleared', () => {
  const p = fresh();
  startRun(p, N, { now: T0, seed: 1, runId: 'r1' });
  playOnline(p, T0, T0 + 30_000);
  assert.throws(() => startRun(p, { mapIndex: 4, nightmare: true }, { now: T0 + 31_000, seed: 2, runId: 'x' }), /Stage 10/);
  const gold = p.gold;
  startRun(p, { mapIndex: 4 }, { now: T0 + 31_000, seed: 2, runId: 'r2' });
  assert.equal(p.gold, gold, 'no cost');
  assert.deepEqual(p.map, { index: 4, nightmare: false });
  assert.equal(p.run.cursor.wave, 1);
  assert.equal(p.lastSummary.reason, 'switch');
  p.cleared.lava_hell = { normal: true };
  startRun(p, { mapIndex: 4, nightmare: true }, { now: T0 + 32_000, seed: 3, runId: 'r3' });
  assert.ok(p.run.nightmare);
});

test('farm by map: Map 1 Gold, Map 2 EXP, Maps 3-5 their item slots; Normal ≤ Rare, Nightmare Epic+', () => {
  const sum = (ctx, key) => { let s = 0; for (let seed = 1; seed <= 200; seed += 1) for (let st = 1; st <= 10; st += 1) { const l = stageRewards({ ctx, stage: st, seed }); s += key === 'items' ? l.items.length : l[key]; } return s; };
  assert.ok(sum({ mapIndex: 0 }, 'gold') > sum({ mapIndex: 2 }, 'gold') * 3, 'Map 1 = Gold');
  assert.ok(sum({ mapIndex: 1 }, 'exp') > sum({ mapIndex: 0 }, 'exp') * 3, 'Map 2 = EXP');
  assert.ok(sum({ mapIndex: 0 }, 'items') * 5 < sum({ mapIndex: 2 }, 'items'), 'Map 1 drops very few items');
  const slots = (mapIndex, nightmare = false) => {
    const out = new Set();
    for (let seed = 1; seed <= 300; seed += 1) for (const it of stageRewards({ ctx: { mapIndex, nightmare }, stage: 10, seed }).items) { out.add(it.slot); out.add(`r:${it.rarity}`); }
    return out;
  };
  const m3 = slots(2);
  assert.ok(m3.has('weapon') && !m3.has('hat') && !m3.has('pants'));
  const m4 = slots(3);
  assert.ok(m4.has('hat') && m4.has('shirt') && !m4.has('weapon'));
  const m5 = slots(4);
  assert.ok(m5.has('pants') && m5.has('shoes') && !m5.has('shirt'));
  assert.ok(![...m3].some((x) => ['r:epic', 'r:legendary', 'r:mythic'].includes(x)), 'Normal: up to Rare');
  const nm = slots(2, true);
  assert.ok(nm.has('r:epic') && nm.has('r:legendary') && !nm.has('r:common'), 'Nightmare: Rare base, Epic+');
});

test('tabs: switching tabs never pauses; closing the page (or no heartbeat for 3 min) does; reopening resumes', () => {
  const p = fresh();
  startRun(p, N, { now: T0, seed: 3, runId: 'r1' });
  playOnline(p, T0, T0 + 10_000);
  syncPlayer(p, T0 + 70_000); // a background tab only wakes about once a minute
  assert.equal(p.run.paused, null, 'still playing');
  syncPlayer(p, T0 + 80_000); // the API syncs before every action
  pausePlayerRun(p, T0 + 80_000); // pagehide
  const tick = runTickAt(p.run, T0 + 80_000);
  const runId = p.run.id;
  syncPlayer(p, T0 + 12 * HOUR);
  assert.equal(p.run.id, runId);
  assert.equal(runTickAt(p.run, T0 + 12 * HOUR), tick, 'nothing happens while closed');
  resumePlayerRun(p, T0 + 12 * HOUR);
  assert.equal(runTickAt(p.run, T0 + 12 * HOUR + 1000), tick + 10 * GAME_SPEED, 'locked 1.5x');
  // No heartbeat at all for a long time: paused HEARTBEAT_TIMEOUT_MS after the last one.
  const q = fresh();
  startRun(q, N, { now: T0, seed: 3, runId: 'q' });
  syncPlayer(q, T0 + 1000);
  syncPlayer(q, T0 + 10 * HOUR);
  assert.ok(q.run.paused);
});

test('time ↔ tick at the locked 1.5x', () => {
  const p = fresh();
  startRun(p, N, { now: T0, seed: 7, runId: 'r' });
  assert.equal(runTickAt(p.run, T0 + 10 * TICK_MS), 15);
  assert.equal(timeAtTick(p.run, 30), T0 + 20 * TICK_MS);
});

test('team slots 3 → 6 max, Gold only (v5.2 prices)', () => {
  const p = fresh();
  assert.deepEqual(nextTeamSlot(3), { slots: 4, cost: 720_000 });
  assert.equal(nextTeamSlot(6), null);
  assert.throws(() => buyTeamSlot(p), /Not enough Gold/);
  p.gold = 10_000_000;
  buyTeamSlot(p);
  buyTeamSlot(p);
  buyTeamSlot(p);
  assert.equal(p.teamSlots, 6);
  assert.equal(p.gold, 10_000_000 - 4_920_000);
  assert.throws(() => buyTeamSlot(p), /All 6 team slots/);
});

test('Sell for Gold: any rarity, +10% per enhance, not in the team, never the last hero; items not worn', () => {
  const p = fresh();
  const rare = newHero('ember_knight', T0);
  rare.plus = 5;
  p.heroes.push(rare);
  const gold = p.gold;
  assert.deepEqual(sellHeroForGold(p, { heroUid: rare.uid }), { gold: 2250 }); // Rare 1,500 × 1.5 (+5)
  assert.equal(p.gold, gold + 2250);
  assert.throws(() => sellHeroForGold(p, { heroUid: p.team[0] }), /Remove from active team/);
  // Down to one hero: it cannot be sold even outside the team.
  const solo = fresh();
  solo.heroes = solo.heroes.slice(0, 1);
  solo.team = [];
  assert.throws(() => sellHeroForGold(solo, { heroUid: solo.heroes[0].uid }), /last remaining hero/);
  p.items.push({ uid: 'w1', slot: 'weapon', kind: 'sword', rarity: 'rare', plus: 2 }, { uid: 'w2', slot: 'weapon', kind: 'sword', rarity: 'common', plus: 0 });
  p.heroes[0].equip.weapon = 'w2';
  assert.equal(sellItemForGold(p, { itemUid: 'w1' }).gold, 360);
  assert.throws(() => sellItemForGold(p, { itemUid: 'w2' }), /Unequip/);
  const view = playerView(p, T0);
  assert.equal(view.heroes[0].sellBlock, 'Remove from active team before selling');
  assert.equal(view.items[0].sellBlock, 'Unequip item before selling');
});

test('empty team: allowed while rearranging; the last squad keeps fighting new Runs', () => {
  const p = fresh();
  strong(p);
  startRun(p, { mapIndex: 2 }, { now: T0, seed: 3, runId: 'r1' });
  const squad = p.run.team.map((m) => m.uid);
  setTeam(p, []);
  assert.deepEqual(p.team, []);
  let t = T0;
  while (p.run.id === 'r1' && t < T0 + HOUR) { t += 4_000; syncPlayer(p, t); }
  assert.notEqual(p.run.id, 'r1', 'a new Run started');
  assert.deepEqual(p.run.team.map((m) => m.uid), squad, 'with the last squad');
  setTeam(p, [squad[0]]);
  startRun(p, { mapIndex: 0 }, { now: t + 1000, seed: 4, runId: 'r2' });
  assert.deepEqual(p.run.team.map((m) => m.uid), [squad[0]]);
});

test('old saves with 7–8 team slots are capped at 6 and refunded', () => {
  const p = fresh();
  p.v = 5;
  p.teamSlots = 8;
  for (let i = 0; i < 5; i += 1) p.heroes.push(newHero('ember_knight', T0));
  p.team = p.heroes.map((h) => h.uid);
  const gold = p.gold;
  syncPlayer(p, T0);
  assert.equal(p.teamSlots, 6);
  assert.equal(p.team.length, 6);
  assert.equal(p.gold, gold + 2_200_000 + 3_200_000);
  assert.equal(p.run.team.length, 6);
});

test('gacha: Gold only, pity guarantees Epic+, 10-pull guarantees Rare+; v5.0 rates', () => {
  const rng = createRng(1);
  for (let i = 0; i < 200; i += 1) assert.equal(rollSummon(rng, { count: 10, pity: 0 }).heroIds.length, 10);
  assert.equal(rollSummon(() => 0.99, { count: 1, pity: PITY_LIMIT - 1 }).pity, 0);
  const p = fresh();
  summon(p, { count: 10 }, createRng(9), T0);
  assert.equal(p.gold, 10000 - 9000);
  assert.throws(() => summon(p, { count: 10 }, createRng(9), T0), GameError);
  assert.equal(SUMMON_RATES.common, 0.55);
});

test('hero enhance burns the duplicate even on failure; heroes in the team cannot be the duplicate', () => {
  const p = fresh();
  const a = newHero('ember_knight', T0);
  const b = newHero('ember_knight', T0);
  a.plus = 8;
  p.heroes.push(a, b);
  p.team.push(b.uid);
  assert.throws(() => enhanceHero(p, { targetUid: a.uid, fodderUid: b.uid }, () => 0), /team/);
  p.team.pop();
  const res = enhanceHero(p, { targetUid: a.uid, fodderUid: b.uid }, () => 0.99);
  assert.equal(res.success, false);
  assert.equal(a.plus, 8);
  assert.ok(!p.heroes.some((h) => h.uid === b.uid), 'duplicate burned');
});

test('changes during a Run wait for the next Run (⏳)', () => {
  const p = fresh();
  const target = p.heroes[0];
  const dup = newHero(target.heroId, T0);
  p.heroes.push(dup);
  startRun(p, N, { now: T0, seed: 1, runId: 'r' });
  const atkInRun = p.run.team[0].stats.atk;
  enhanceHero(p, { targetUid: target.uid, fodderUid: dup.uid }, () => 0);
  assert.equal(p.run.team[0].stats.atk, atkInRun, 'the Run keeps the locked stats');
  assert.ok(playerView(p, T0 + 1000).heroes.find((h) => h.uid === target.uid).pending.atk > 0);
  setTeam(p, [target.uid]);
  assert.ok(playerView(p, T0 + 1000).teamPending);
});

test('items: 5 slots with their own stats, class weapons, Gold-only enhance, auto-equip; Epic+ = NFT', () => {
  const p = fresh();
  const knight = p.heroes.find((h) => h.heroId === 'rookie_knight');
  p.items.push(
    { uid: 'w1', slot: 'weapon', kind: 'bow', rarity: 'rare', plus: 0 },
    { uid: 'w2', slot: 'weapon', kind: 'sword', rarity: 'rare', plus: 0 },
    { uid: 'h1', slot: 'hat', kind: 'hat', rarity: 'common', plus: 0 },
    { uid: 's1', slot: 'shirt', kind: 'shirt', rarity: 'epic', plus: 0 },
    { uid: 'p1', slot: 'pants', kind: 'pants', rarity: 'common', plus: 0 },
    { uid: 'b1', slot: 'shoes', kind: 'shoes', rarity: 'common', plus: 0 },
  );
  const keys = (uid) => Object.keys(itemStats(p.items.find((i) => i.uid === uid))).sort();
  assert.deepEqual(keys('w2'), ['atk', 'crit', 'spd']);
  assert.deepEqual(keys('h1'), ['critRes', 'hp']);
  assert.deepEqual(keys('s1'), ['def', 'hp']);
  assert.deepEqual(keys('p1'), ['def', 'eva', 'hp']);
  assert.deepEqual(keys('b1'), ['crit', 'spd']);
  assert.throws(() => equipItem(p, { heroUid: knight.uid, slot: 'weapon', itemUid: 'w1' }), /Class/);
  assert.throws(() => equipItem(p, { heroUid: knight.uid, slot: 'hat', itemUid: 's1' }), /slot/);
  autoEquip(p, [knight.uid]);
  assert.deepEqual(knight.equip, { weapon: 'w2', hat: 'h1', shirt: 's1', pants: 'p1', shoes: 'b1' });
  const s = heroStats(knight, new Map(p.items.map((i) => [i.uid, i])));
  assert.ok(s.eva > 0 && s.critRes > 0);
  assert.equal(enhanceItem(p, { itemUid: 'w2' }, () => 0).plus, 1);
  const view = playerView(p, T0);
  assert.equal(view.items.find((i) => i.uid === 's1').nft, true);
  assert.equal(view.items.find((i) => i.uid === 'w2').nft, false);
  assert.equal(view.heroes[0].nft, false, 'Common heroes are not NFTs');
});

test('EVA dodges hits (Miss)', () => {
  const p = fresh();
  const run = startRun(p, N, { now: T0, seed: 4, runId: 'r' });
  const team = run.team.map((h) => ({ ...h, stats: { ...h.stats, eva: 40 } }));
  const r = simulateWave({ team, teamState: team.map((h) => ({ hp: h.stats.hp })), ctx: N, stage: 3, seed: 4, record: true });
  assert.ok(r.events.some((e) => e.hits.some((h) => h.miss)));
});

test('Bag: 100 slots; when full, new items turn into Gold', () => {
  const p = fresh();
  assert.equal(BAG_START_SLOTS, 100);
  for (let i = 0; i < BAG_START_SLOTS; i += 1) p.items.push({ uid: `x${i}`, slot: 'shirt', kind: 'shirt', rarity: 'common', plus: 0 });
  strong(p);
  startRun(p, { mapIndex: 2 }, { now: T0, seed: 21, runId: 'r' });
  const gold0 = p.gold;
  playOnline(p, T0, T0 + 20 * 60_000);
  assert.equal(p.items.length, BAG_START_SLOTS, 'never above capacity');
  assert.ok(p.stats.itemsToGold > 0 && p.gold - gold0 >= ITEM_GOLD_VALUE.common);
});

test('old saves (2 item slots, Endless Wave) are migrated', () => {
  const p = fresh();
  p.v = 3;
  p.teamSlots = 3;
  p.bestWave = 120;
  p.items.push({ uid: 'a', slot: 'armor', kind: 'armor', rarity: 'rare', plus: 2 });
  p.heroes[0].equip = { weapon: null, armor: 'a' };
  p.run = { old: true };
  syncPlayer(p, T0);
  assert.equal(p.items[0].slot, 'shirt');
  assert.deepEqual(p.heroes[0].equip, { weapon: null, hat: null, shirt: 'a', pants: null, shoes: null });
  assert.equal(p.bagSlots, 100);
  assert.equal(p.bestWave, undefined);
  assert.ok(p.run && p.run.cursor.wave === 1, 'a fresh v5.0 Run');
});

test('Resurrection: only Legendary+ Healers, raises the latest fallen ally', () => {
  assert.equal(resurrectionCharges({ class: 'healer', heroId: 'apprentice_cleric' }), 0);
  assert.equal(resurrectionCharges({ class: 'healer', heroId: 'celestial_oracle' }), 1);
  assert.equal(resurrectionCharges({ class: 'healer', heroId: 'phoenix_saint' }), 2);
  const p = fresh();
  const oracle = newHero('celestial_oracle', T0);
  p.heroes.push(oracle);
  p.teamSlots = 4;
  setTeam(p, [...p.team, oracle.uid]);
  const run = startRun(p, N, { now: T0, seed: 5, runId: 'r' });
  const team = run.team.map((h) => (h.class === 'healer' ? { ...h, stats: { ...h.stats, hp: 99999, def: 9999 } } : { ...h, stats: { ...h.stats, def: 0, hp: 40, eva: 0 } }));
  const state = team.map((h) => ({ hp: h.stats.hp, res: resurrectionCharges(h), died: 0 }));
  const r = simulateWave({ team, teamState: state, ctx: N, stage: 9, seed: 5, record: true });
  const raised = r.events.filter((e) => e.skill === 'resurrect' && e.type === 'skill');
  assert.equal(raised.length, 1, 'once per Run for Legendary');
  assert.ok(raised[0].hits[0].revive && raised[0].hits[0].hp === Math.round(40 * 0.25));
  assert.equal(r.teamState[team.findIndex((h) => h.heroId === 'celestial_oracle')].res, 0);
  assert.deepEqual([RANGE.archer, RANGE.mage, RANGE.healer], [207, 162, 150]);
});

test('a full Normal Run on every map ends (no stall) and every map has its farm label', () => {
  const p = fresh();
  strong(p);
  for (let m = 0; m < 5; m += 1) {
    assert.ok(MAPS[m].farm && MAPS[m].drops.length);
    const run = createRun({ id: 'x', team: startRun(p, { mapIndex: m }, { now: T0, seed: m + 1, runId: `m${m}` }).team, mapIndex: m, seed: m + 1, now: 0 });
    advanceRun(run, 10_000_000);
    assert.ok(run.ended && ['cleared', 'wiped'].includes(run.endReason));
  }
  void RARITIES; void HEARTBEAT_TIMEOUT_MS;
});

// ---------- New player + free coupons ----------

const getHeroDefRarity = (id) => getHeroDef(id).rarity;

test('new player: no heroes, no team, no run, 3 unused Common coupons', () => {
  const p = createPlayer({ id: 'n1', name: 'New', now: T0 });
  assert.equal(p.heroes.length, 0);
  assert.deepEqual(p.team, []);
  syncPlayer(p, T0 + 5_000);
  assert.equal(p.run, null, 'nothing to fight with yet');
  const view = playerView(p, T0 + 5_000);
  assert.deepEqual(view.coupons, { left: 3, total: 3, rarity: 'common' });
  assert.equal(new Set(p.coupons.map((c) => c.id)).size, 3);
});

test('coupon summon: Common only, adds the hero to the collection, 1 coupon each', () => {
  const p = createPlayer({ id: 'n2', name: 'New', now: T0 });
  for (let i = 1; i <= 3; i += 1) {
    const r = redeemCoupon(p, { requestId: `req-${i}-aaaaaaaa` }, createRng(i * 77), T0 + i);
    assert.equal(r.heroes.length, 1);
    assert.equal(r.couponsLeft, 3 - i);
    assert.equal(getHeroDefRarity(r.heroes[0].heroId), 'common');
    assert.ok(p.heroes.some((h) => h.uid === r.heroes[0].uid));
  }
  assert.equal(p.heroes.length, 3);
  assert.equal(p.coupons.every((c) => c.usedAt && c.heroUid), true);
});

test('coupon summon: used up → refused; nothing changes', () => {
  const p = createPlayer({ id: 'n3', name: 'New', now: T0 });
  for (let i = 0; i < 3; i += 1) redeemCoupon(p, { requestId: `use-${i}-bbbbbbbb` }, createRng(i), T0);
  const before = JSON.stringify(p);
  assert.throws(() => redeemCoupon(p, { requestId: 'one-more-cccccccc' }, createRng(9), T0), (e) => e instanceof GameError && e.code === 'NO_COUPON');
  assert.equal(JSON.stringify(p), before);
});

test('coupon summon: the same request id never uses a second coupon (double click / retry / reload)', () => {
  const p = createPlayer({ id: 'n4', name: 'New', now: T0 });
  const a = redeemCoupon(p, { requestId: 'same-click-dddddddd' }, createRng(5), T0);
  const b = redeemCoupon(p, { requestId: 'same-click-dddddddd' }, createRng(6), T0 + 10);
  assert.equal(b.replay, true);
  assert.deepEqual(b.heroes, a.heroes, 'same hero returned');
  assert.equal(p.heroes.length, 1);
  assert.equal(p.coupons.filter((c) => !c.usedAt).length, 2);
  // A different id is a different click and takes the next coupon.
  redeemCoupon(p, { requestId: 'other-click-eeeeeeee' }, createRng(7), T0 + 20);
  assert.equal(p.coupons.filter((c) => !c.usedAt).length, 1);
});

test('coupon replay log is capped', () => {
  const p = createPlayer({ id: 'n5', name: 'New', now: T0 });
  p.coupons = Array.from({ length: 50 }, (_, i) => ({ id: `c${i}`, rarity: 'common', usedAt: null, heroUid: null }));
  for (let i = 0; i < 40; i += 1) redeemCoupon(p, { requestId: `log-${i}-ffffffff` }, createRng(i), T0);
  assert.ok(Object.keys(p.couponLog).length <= 30);
});

test('old saves (v6) keep their heroes and get no coupons', () => {
  const p = fresh();
  p.v = 6; delete p.coupons; delete p.couponLog;
  syncPlayer(p, T0 + 1000);
  assert.equal(p.v, SAVE_VERSION);
  assert.equal(p.heroes.length, 3);
  assert.equal(playerView(p, T0 + 1000).coupons.left, 0);
  assert.throws(() => redeemCoupon(p, { requestId: 'old-save-gggggggg' }, createRng(1), T0), /No free summon coupons/);
});

test('paid (coin) summon: no Gold taken, pity applies, the same payment never rolls twice', () => {
  const p = createPlayer({ id: 'c1', name: 'Coin', now: T0 });
  const gold = p.gold;
  const a = grantPaidSummon(p, { count: 10, txKey: 'kub:0xaaa' }, createRng(3), T0);
  assert.equal(a.heroes.length, 10);
  assert.equal(p.heroes.length, 10);
  assert.equal(p.gold, gold, 'Gold untouched');
  assert.equal(p.stats.summons, 10);
  const again = grantPaidSummon(p, { count: 10, txKey: 'kub:0xaaa' }, createRng(99), T0 + 5);
  assert.equal(again.replay, true);
  assert.deepEqual(again.heroes.map((h) => h.uid), a.heroes.map((h) => h.uid));
  assert.equal(p.heroes.length, 10, 'no second roll');
  grantPaidSummon(p, { count: 1, txKey: 'kub:0xbbb' }, createRng(4), T0 + 9);
  assert.equal(p.heroes.length, 11, 'a different payment rolls');
});

// ---------- Hero Market ----------
import { listHero, returnListedHero, checkBuy, receiveBoughtHero, marketFee, marketProceeds, listingView, HERO_CATALOG } from '../index.js';

const epicHeroId = () => HERO_CATALOG.find((h) => h.rarity === 'epic').id;
const commonHeroId = () => HERO_CATALOG.find((h) => h.rarity === 'common').id;
function sellerWith(heroId) {
  const p = fresh();
  const h = { ...newHero(heroId, T0), plus: 3, level: 12 };
  p.heroes.push(h);
  return { p, h };
}

test('market: only Epic+ heroes can be listed; Common is refused', () => {
  const { p, h } = sellerWith(commonHeroId());
  assert.throws(() => listHero(p, { heroUid: h.uid, price: 1000 }, T0), (e) => e instanceof GameError && e.code === 'CANNOT_LIST');
  assert.ok(p.heroes.includes(h), 'a refused listing changes nothing');
});

test('market: the hero goes into escrow, keeps level and +, and gear stays in the Bag', () => {
  const { p, h } = sellerWith(epicHeroId());
  const l = listHero(p, { heroUid: h.uid, price: 1000 }, T0);
  assert.equal(p.heroes.some((x) => x.uid === h.uid), false);
  assert.equal(l.status, 'active');
  assert.equal(l.hero.level, 12);
  assert.equal(l.hero.plus, 3);
  assert.equal(l.sellerId, p.id);
});

test('market: team heroes, the last hero and bad prices cannot be listed', () => {
  const { p, h } = sellerWith(epicHeroId());
  p.team = [h.uid];
  assert.throws(() => listHero(p, { heroUid: h.uid, price: 1000 }, T0), (e) => e.code === 'CANNOT_LIST');
  p.team = [];
  for (const price of [0, 99, 1.5, -5, 1e12, NaN]) {
    assert.throws(() => listHero(p, { heroUid: h.uid, price }, T0), (e) => e.code === 'BAD_PRICE', `price ${price}`);
  }
  const solo = createPlayer({ id: 'solo', name: 'S', now: T0 });
  const only = newHero(epicHeroId(), T0);
  solo.heroes = [only];
  assert.throws(() => listHero(solo, { heroUid: only.uid, price: 1000 }, T0), (e) => e.code === 'CANNOT_LIST');
});

test('market: buying takes the full price, gives the hero with level and +, refuses own listing and poor buyers', () => {
  const { p: seller, h } = sellerWith(epicHeroId());
  const l = listHero(seller, { heroUid: h.uid, price: 1000 }, T0);
  const buyer = createPlayer({ id: 'b1', name: 'Buyer', now: T0 });
  buyer.gold = 999;
  assert.throws(() => checkBuy(buyer, l), (e) => e.code === 'NOT_ENOUGH_GOLD');
  assert.throws(() => checkBuy(seller, l), (e) => e.code === 'OWN_LISTING');
  buyer.gold = 5000;
  checkBuy(buyer, l);
  const got = receiveBoughtHero(buyer, l, T0);
  assert.equal(buyer.gold, 4000);
  assert.equal(got.level, 12);
  assert.equal(got.plus, 3);
  assert.notEqual(got.uid, h.uid, 'the buyer gets a new uid');
  assert.deepEqual(Object.values(got.equip).filter(Boolean), []);
});

test('market: fee is 5% rounded down, taken from the seller; cancel returns the hero', () => {
  assert.equal(marketFee(1000), 50);
  assert.equal(marketProceeds(1000), 950);
  assert.equal(marketFee(100), 5);
  assert.equal(marketFee(119), 5);
  const { p, h } = sellerWith(epicHeroId());
  const l = listHero(p, { heroUid: h.uid, price: 500 }, T0);
  const before = p.heroes.length;
  returnListedHero(p, l, T0);
  assert.equal(p.heroes.length, before + 1);
  assert.equal(p.heroes.at(-1).plus, 3);
  const view = listingView(l, p.id);
  assert.equal(view.mine, true);
  assert.equal(view.proceeds, 475);
});

test('market KUB: needs a linked wallet, exact decimal price, fixed seller address, no Gold change', () => {
  const { p, h } = sellerWith(epicHeroId());
  assert.throws(() => listHero(p, { heroUid: h.uid, currency: 'kub', priceKub: '0.5' }, T0), (e) => e.code === 'WALLET_NOT_LINKED');
  p.wallets = { kub: { address: '0xabc0000000000000000000000000000000000001' } };
  for (const bad of ['0.00001', '0', '-1', '1e5', 'abc', '', '9999999999', '0.1234567890123456789']) {
    assert.throws(() => listHero(p, { heroUid: h.uid, currency: 'kub', priceKub: bad }, T0), (e) => e.code === 'BAD_PRICE', bad);
  }
  assert.ok(p.heroes.includes(h), 'refused listings keep the hero');
  const l = listHero(p, { heroUid: h.uid, currency: 'kub', priceKub: '0.5' }, T0);
  assert.equal(l.currency, 'kub');
  assert.equal(l.priceWei, '500000000000000000');
  assert.equal(l.sellerAddress, '0xabc0000000000000000000000000000000000001');
  const v = listingView(l, 'someone');
  assert.equal(v.priceKub, '0.5');
  assert.equal(v.fee, 0);
  const buyer = createPlayer({ id: 'b2', name: 'B', now: T0 });
  assert.throws(() => checkBuy(buyer, l), (e) => e.code === 'WRONG_CURRENCY', 'a KUB hero cannot be bought with Gold');
  const gold = buyer.gold;
  receiveBoughtHero(buyer, l, T0);
  assert.equal(buyer.gold, gold, 'KUB listings never touch the buyer Gold');
});
