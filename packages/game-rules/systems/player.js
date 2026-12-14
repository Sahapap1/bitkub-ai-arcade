import {
  STARTING_GOLD, STAMINA_MAX, RUN_STAMINA_COST, SUMMON_COST, RUN_SPEEDS, WAVES_PER_MAP,
} from '@pwd/shared/constants';
import { randomId } from '@pwd/shared/utils';
import { STARTER_HEROES, getHeroDef, CLASS_INFO } from '../data/heroes.js';
import { heroStats, powerScore } from './stats.js';
import {
  teamSlotsFor, nextSlotUnlock, unlockedCheckpoints, unlockedCycles, staminaNow, addExp, expToNext, levelCap,
} from './progression.js';
import { rollSummon } from './gacha.js';
import { isHeroLocked, fodderFor } from './blacksmith.js';
import { createRun, runStatus, setRunSpeed, currentSpeed } from '../engine/run.js';
import { fail } from './errors.js';

export { GameError } from './errors.js';

export const newHero = (heroId, nft, now) => ({
  uid: randomId('h'), heroId, nft, level: 1, exp: 0, plus: 0,
  equip: { weapon: null, armor: null, boots: null }, isNew: true, obtainedAt: now,
});

export function createPlayer({ id, name, now }) {
  const heroes = STARTER_HEROES.map((heroId) => ({ ...newHero(heroId, false, now), isNew: false }));
  return {
    id,
    name,
    createdAt: now,
    gold: STARTING_GOLD,
    token: 0,
    stones: 0,
    tickets: 1,
    stamina: { value: STAMINA_MAX, updatedAt: now },
    bestWave: 0,
    heroes,
    items: [],
    team: heroes.map((h) => h.uid),
    pity: 0,
    run: null,
    lastResult: null,
    stats: { runs: 0, summons: 0 },
    settings: { sound: true, graphics: 'high' },
  };
}

const itemsMap = (player) => new Map(player.items.map((i) => [i.uid, i]));

// ---------- Team ----------

export function setTeam(player, heroUids) {
  const unique = [...new Set(heroUids)];
  if (unique.length === 0) fail('EMPTY_TEAM', 'ต้องมีฮีโร่ในทีมอย่างน้อย 1 ตัว');
  const slots = teamSlotsFor(player.bestWave);
  if (unique.length > slots) fail('TEAM_FULL', `ทีมมีได้สูงสุด ${slots} ตัว`);
  unique.forEach((uid) => { if (!player.heroes.some((h) => h.uid === uid)) fail('HERO_NOT_FOUND', 'ไม่พบฮีโร่', 404); });
  player.team = unique;
}

export function markHeroesSeen(player) {
  player.heroes.forEach((h) => { h.isNew = false; });
}

// ---------- Shop ----------

export function summon(player, { count, currency }, rng, now) {
  if (currency === 'ticket') {
    if (player.tickets < count) fail('NOT_ENOUGH_TICKETS', 'ตั๋วสุ่มไม่พอ');
    player.tickets -= count;
  } else {
    const cost = SUMMON_COST[currency][count];
    if (player[currency] < cost) fail(currency === 'gold' ? 'NOT_ENOUGH_GOLD' : 'NOT_ENOUGH_TOKEN', currency === 'gold' ? 'Gold ไม่พอ' : 'Token ไม่พอ');
    player[currency] = Math.round((player[currency] - cost) * 1000) / 1000;
  }
  const owned = new Set(player.heroes.map((h) => h.heroId));
  const { heroIds, pity } = rollSummon(rng, { count, pity: player.pity });
  player.pity = pity;
  player.stats.summons += count;
  // Heroes from summons are NFT Heroes (GDD 5.1). On-chain minting is Phase 3; for now they are off-chain records.
  const heroes = heroIds.map((heroId) => {
    const h = newHero(heroId, true, now);
    const duplicate = owned.has(heroId);
    owned.add(heroId);
    player.heroes.push(h);
    return { ...h, duplicate };
  });
  return { heroes, pity };
}

// ---------- Runs ----------

export function startRun(player, { startWave }, { now, seed, runId }) {
  if (player.run) fail('RUN_ACTIVE', 'มี Run กำลังวิ่งอยู่แล้ว');
  if (!unlockedCheckpoints(player.bestWave).includes(startWave)) fail('BAD_CHECKPOINT', 'Checkpoint นี้ยังไม่ปลดล็อก');
  if (player.team.length === 0) fail('EMPTY_TEAM', 'ยังไม่ได้จัดทีม');
  const stamina = staminaNow(player.stamina, now);
  if (stamina.value < RUN_STAMINA_COST) fail('NOT_ENOUGH_STAMINA', 'Stamina ไม่พอ');
  player.stamina = { value: stamina.value - RUN_STAMINA_COST, updatedAt: stamina.value >= STAMINA_MAX ? now : stamina.updatedAt };

  const items = itemsMap(player);
  const team = player.team.map((uid) => {
    const h = player.heroes.find((x) => x.uid === uid);
    const def = getHeroDef(h.heroId);
    return { uid: h.uid, heroId: h.heroId, class: def.class, row: CLASS_INFO[def.class].row, nft: h.nft, level: h.level, plus: h.plus, stats: heroStats(h, items) };
  });
  player.run = createRun({ id: runId, team, startWave, seed, now });
  player.stats.runs += 1;
  return player.run;
}

export function changeRunSpeed(player, speed, now) {
  if (!player.run) fail('NO_RUN', 'ไม่มี Run');
  if (!RUN_SPEEDS.includes(speed)) fail('BAD_SPEED', 'ความเร็วไม่ถูกต้อง');
  if (currentSpeed(player.run) !== speed) setRunSpeed(player.run, speed, now);
}

export function stopRun(player, now) {
  if (!player.run) fail('NO_RUN', 'ไม่มี Run');
  const status = runStatus(player.run, now);
  if (!status.finished) player.run.timing.stoppedAt = now;
}

/** Pays out a finished run: 100% of the loot, EXP, Best Wave, unlocks (GDD 4.3). */
export function claimRun(player, now) {
  if (!player.run) fail('NO_RUN', 'ไม่มี Run');
  const status = runStatus(player.run, now);
  if (!status.finished) fail('RUN_NOT_FINISHED', 'Run ยังไม่จบ');
  const { loot } = status;
  const before = { slots: teamSlotsFor(player.bestWave), checkpoints: unlockedCheckpoints(player.bestWave), bestWave: player.bestWave };

  player.gold += loot.gold;
  player.token = Math.round((player.token + loot.token) * 1000) / 1000;
  player.stones += loot.stones;
  player.tickets += loot.tickets;
  player.items.push(...loot.items);
  const levelUps = [];
  for (const member of player.run.team) {
    const hero = player.heroes.find((h) => h.uid === member.uid);
    if (!hero) continue;
    const gained = addExp(hero, loot.exp);
    if (gained) levelUps.push({ uid: hero.uid, heroId: hero.heroId, level: hero.level, gained });
  }
  if (status.lastClearedWave) player.bestWave = Math.max(player.bestWave, status.lastClearedWave);

  const result = {
    runId: player.run.id,
    startWave: player.run.startWave,
    reachedWave: status.currentWave,
    wavesCleared: status.wavesCleared,
    endReason: status.endReason,
    loot,
    levelUps,
    newBest: player.bestWave > before.bestWave ? player.bestWave : null,
    newSlots: teamSlotsFor(player.bestWave) > before.slots ? teamSlotsFor(player.bestWave) : null,
    newCheckpoints: unlockedCheckpoints(player.bestWave).filter((c) => !before.checkpoints.includes(c)),
    claimedAt: now,
  };
  player.lastResult = result;
  player.run = null;
  return result;
}

// ---------- Views ----------

/** What the browser needs to play back the run from now on. */
export function runView(run, now) {
  const s = runStatus(run, now);
  return {
    id: run.id,
    seed: run.seed,
    startWave: run.startWave,
    team: run.team,
    speed: currentSpeed(run),
    startedAt: run.timing.startedAt,
    tick: s.tick,
    finished: s.finished,
    endReason: s.endReason,
    currentWave: s.currentWave,
    current: { wave: s.current.wave, startTick: s.current.startTick, startState: s.current.startState },
    wavesCleared: s.wavesCleared,
    loot: s.loot,
  };
}

export function playerView(player, now) {
  const items = itemsMap(player);
  const stamina = staminaNow(player.stamina, now);
  const heroes = player.heroes.map((h) => {
    const stats = heroStats(h, items);
    return {
      ...h,
      stats,
      power: powerScore(stats),
      locked: isHeroLocked(player, h.uid),
      inTeam: player.team.includes(h.uid),
      duplicates: fodderFor(player, h).length,
      expToNext: expToNext(h.level),
      levelCap: levelCap(h),
    };
  });
  return {
    id: player.id,
    name: player.name,
    gold: player.gold,
    token: player.token,
    stones: player.stones,
    tickets: player.tickets,
    stamina: { ...stamina, max: STAMINA_MAX },
    bestWave: player.bestWave,
    teamSlots: teamSlotsFor(player.bestWave),
    nextSlot: nextSlotUnlock(player.bestWave),
    checkpoints: unlockedCheckpoints(player.bestWave),
    latestCheckpoint: unlockedCheckpoints(player.bestWave).at(-1),
    cycles: unlockedCycles(player.bestWave),
    wavesPerMap: WAVES_PER_MAP,
    heroes,
    items: player.items,
    team: player.team,
    pity: player.pity,
    run: player.run ? runView(player.run, now) : null,
    lastResult: player.lastResult,
    settings: player.settings,
    serverTime: now,
  };
}
