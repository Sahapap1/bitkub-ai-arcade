import {
  STARTING_GOLD, SUMMON_COST, RUN_SPEEDS, WAVES_PER_MAP, BAG_START_SLOTS, ITEM_GOLD_VALUE,
  DEFEAT_SCREEN_MS, AUTO_RESTART_MS, HEARTBEAT_TIMEOUT_MS, TEAM_SLOT_UNLOCKS, START_TEAM_SLOTS,
} from '@pwd/shared/constants';
import { randomId, hashSeed } from '@pwd/shared/utils';
import { STARTER_HEROES, getHeroDef, CLASS_INFO } from '../data/heroes.js';
import { getBuff } from '../data/buffs.js';
import { heroStats, powerScore } from './stats.js';
import {
  nextTeamSlot, unlockedCheckpoints, unlockedCycles, addExp, expToNext, levelCap,
} from './progression.js';
import { rollSummon } from './gacha.js';
import { isHeroLocked, inRun, fodderFor } from './blacksmith.js';
import { chooseBuff, heldBuffs } from './buffs.js';
import {
  createRun, advanceRun, takeFinishedLoot, runTickAt, timeAtTick, setRunSpeed, currentSpeed, currentWave, pauseRun, resumeRun,
} from '../engine/run.js';
import { fail } from './errors.js';

export { GameError } from './errors.js';

// Saves from older prototypes (Stage RPG / v1 Stamina) use another shape; the API treats them as unknown.
export const SAVE_VERSION = 3;

export const newHero = (heroId, now) => ({
  uid: randomId('h'), heroId, level: 1, exp: 0, plus: 0,
  equip: { weapon: null, armor: null }, isNew: true, obtainedAt: now,
});

export function createPlayer({ id, name, now }) {
  // ❓ GDD 4.9: whether the 3 starter heroes are free NFTs is still open; they are given for now.
  const heroes = STARTER_HEROES.map((heroId) => ({ ...newHero(heroId, now), isNew: false }));
  return {
    v: SAVE_VERSION,
    id,
    name,
    createdAt: now,
    gold: STARTING_GOLD,
    bestWave: 0,
    heroes,
    items: [],
    bagSlots: BAG_START_SLOTS,
    teamSlots: START_TEAM_SLOTS,
    team: heroes.map((h) => h.uid),
    pity: 0,
    auto: true, // AUTO is on by default (GDD 4.3)
    speed: 1,
    run: null,
    lastDefeat: null,
    lastSeen: now,
    stats: { runs: 0, summons: 0, defeats: 0, itemsToGold: 0 },
    settings: { sound: true, graphics: 'high' },
  };
}

const itemsMap = (player) => new Map(player.items.map((i) => [i.uid, i]));

/** Team snapshot for a new Run: stats are locked until the Run ends (GDD 4.3). */
function snapshotTeam(player) {
  const items = itemsMap(player);
  return player.team.map((uid) => {
    const h = player.heroes.find((x) => x.uid === uid);
    const def = getHeroDef(h.heroId);
    return { uid: h.uid, heroId: h.heroId, class: def.class, row: CLASS_INFO[def.class].row, level: h.level, plus: h.plus, stats: heroStats(h, items) };
  }).filter(Boolean);
}

function beginRun(player, { startWave, seed, runId, now }) {
  if (!player.team.length) fail('EMPTY_TEAM', 'ยังไม่ได้จัดทีม');
  player.run = createRun({ id: runId, team: snapshotTeam(player), startWave, seed, now, speed: player.speed, bestAtStart: player.bestWave, auto: player.auto });
  player.stats.runs += 1;
  return player.run;
}

/** Puts finished-wave loot into the account at once (GDD 4.11). A full Bag turns new items into Gold (❓ proposal). */
function creditLoot(player, run, tick) {
  const { loot, lastCleared } = takeFinishedLoot(run, tick);
  player.gold += loot.gold;
  for (const item of loot.items) {
    if (player.items.length >= player.bagSlots) {
      player.gold += ITEM_GOLD_VALUE[item.rarity];
      player.stats.itemsToGold += 1;
    } else {
      player.items.push({ ...item, isNew: true });
    }
  }
  if (loot.exp) {
    for (const member of run.team) {
      const hero = player.heroes.find((h) => h.uid === member.uid);
      if (hero) addExp(hero, loot.exp); // ❓ GDD 4.3: the new level counts from the next Run
    }
  }
  if (lastCleared) player.bestWave = Math.max(player.bestWave, lastCleared);
}

function endRun(player, reason, now) {
  const run = player.run;
  const items = run.totals.items;
  player.lastDefeat = {
    runId: run.id,
    reason,
    startWave: run.startWave,
    reachedWave: run.endWave ?? currentWave(run, runTickAt(run, now))?.wave ?? run.startWave,
    gold: run.totals.gold,
    weapons: items.filter((i) => i.slot === 'weapon').length,
    armors: items.filter((i) => i.slot === 'armor').length,
    at: now,
  };
  if (reason === 'wiped') player.stats.defeats += 1;
  player.run = null;
}

/**
 * Brings the player up to `now`: simulates the Run, credits loot, ends a wiped Run after the defeat
 * screen and, with AUTO on, starts the next Run at Wave 1 two seconds after the wipe (GDD v4.0 4.1).
 * No offline play (GDD v4.1 9): when no heartbeat came for HEARTBEAT_TIMEOUT_MS the Run is paused at
 * that moment, so nothing is simulated or earned while the player is away.
 * Call before every read or action. Mutates player.
 */
export function syncPlayer(player, now) {
  player.teamSlots ??= Math.max(START_TEAM_SLOTS, Math.min(player.team.length, 8)); // saves made before v3.2
  delete player.lastAway; // v4.0: no offline summary any more
  if (player.run) { // Runs saved before v4.0
    player.run.autoPicks ??= [];
    player.run.auto ??= player.auto;
    player.run.speed ??= player.run.timing.segments.at(-1).speed || player.speed;
    player.run.paused ??= null;
  }
  const prevSeen = player.lastSeen ?? now;
  const lostAt = now - prevSeen > HEARTBEAT_TIMEOUT_MS ? prevSeen + HEARTBEAT_TIMEOUT_MS : null;

  for (let guard = 0; guard < 100 && player.run; guard += 1) {
    const run = player.run;
    if (lostAt !== null && !run.paused) pauseRun(run, lostAt);
    const tick = runTickAt(run, now);
    advanceRun(run, tick);
    creditLoot(player, run, tick);
    if (!run.ended) break;
    const wipeAt = timeAtTick(run, run.endTick);
    const restartAt = wipeAt + (player.auto ? AUTO_RESTART_MS : DEFEAT_SCREEN_MS);
    if (now < restartAt) break; // the defeat screen is still up
    endRun(player, 'wiped', wipeAt);
    if (!player.auto) break;
    beginRun(player, { startWave: 1, seed: hashSeed(run.seed, player.stats.runs), runId: randomId('r'), now: restartAt });
  }

  player.lastSeen = now;
  // AUTO on and nothing running: play on from Wave 1.
  if (!player.run && player.auto && player.team.length) {
    beginRun(player, { startWave: 1, seed: hashSeed(Math.floor(now / 1000), player.stats.runs, 99), runId: randomId('r'), now });
  }
  return player;
}

/** The tab was hidden / closed (UI 2.9): the Run stops at once. */
export function pausePlayerRun(player, now) {
  if (player.run && !player.run.ended) pauseRun(player.run, now);
}

/** [▶ เล่นต่อ]: the Run goes on from the same wave. */
export function resumePlayerRun(player, now) {
  if (player.run) resumeRun(player.run, now);
}

// ---------- Team ----------

/** Team changes are allowed during a Run and take effect in the next Run (GDD 4.3). */
export function setTeam(player, heroUids) {
  const unique = [...new Set(heroUids)];
  if (unique.length === 0) fail('EMPTY_TEAM', 'ต้องมีฮีโร่ในทีมอย่างน้อย 1 ตัว');
  const slots = player.teamSlots;
  if (unique.length > slots) fail('TEAM_FULL', `ทีมมีได้สูงสุด ${slots} ตัว`);
  unique.forEach((uid) => { if (!player.heroes.some((h) => h.uid === uid)) fail('HERO_NOT_FOUND', 'ไม่พบฮีโร่', 404); });
  player.team = unique;
}

/** Buy the next team slot: Best Wave reached and Gold paid (GDD 4.6, Blacksmith > ขยายช่องทีม). */
export function buyTeamSlot(player) {
  const next = nextTeamSlot(player.teamSlots);
  if (!next) fail('TEAM_MAX', 'ช่องทีมครบ 8 ช่องแล้ว');
  if (player.bestWave < next.wave) fail('WAVE_LOW', `ต้องถึง Best Wave ${next.wave} ก่อน`);
  if (player.gold < next.cost) fail('NO_GOLD', 'Gold ไม่พอ');
  player.gold -= next.cost;
  player.teamSlots = next.slots;
  return { slots: player.teamSlots };
}

export function markHeroesSeen(player) {
  player.heroes.forEach((h) => { h.isNew = false; });
}

export function markItemsSeen(player) {
  player.items.forEach((i) => { i.isNew = false; });
}

// ---------- Shop ----------

/** Summon with Gold only (GDD 5.1, v3.0). Every hero is an NFT. */
export function summon(player, { count }, rng, now) {
  const cost = SUMMON_COST[count];
  if (player.gold < cost) fail('NOT_ENOUGH_GOLD', 'Gold ไม่พอ');
  player.gold -= cost;
  const owned = new Set(player.heroes.map((h) => h.heroId));
  const { heroIds, pity } = rollSummon(rng, { count, pity: player.pity });
  player.pity = pity;
  player.stats.summons += count;
  // Minting on-chain comes with the Marketplace (Phase 3); for now heroes are off-chain records.
  const heroes = heroIds.map((heroId) => {
    const h = newHero(heroId, now);
    const duplicate = owned.has(heroId);
    owned.add(heroId);
    player.heroes.push(h);
    return { ...h, duplicate };
  });
  return { heroes, pity };
}

// ---------- Runs ----------

/** PLAY (Wave 1) or start from a Checkpoint (GDD 4.4). A Run in progress ends; its buffs are lost. */
export function startRun(player, { startWave }, { now, seed, runId }) {
  if (!unlockedCheckpoints(player.bestWave).includes(startWave)) fail('BAD_CHECKPOINT', 'Checkpoint นี้ยังไม่ปลดล็อก');
  if (player.run) endRun(player, 'checkpoint', now);
  return beginRun(player, { startWave, seed, runId, now });
}

export function changeRunSpeed(player, speed, now) {
  if (!RUN_SPEEDS.includes(speed)) fail('BAD_SPEED', 'ความเร็วไม่ถูกต้อง');
  player.speed = speed;
  if (player.run) setRunSpeed(player.run, speed, now);
}

export function setAuto(player, auto) {
  player.auto = Boolean(auto);
  if (player.run) player.run.auto = player.auto;
}

/** Pick (or skip with null) the open Run Buff choice. It counts from the next wave (GDD 4.8). */
export function pickBuff(player, { buffId, replace }) {
  const run = player.run ?? fail('NO_RUN', 'ไม่มี Run');
  if (run.ended) fail('RUN_ENDED', 'ทีมพ่ายแพ้แล้ว — บัฟหายทั้งหมด');
  return chooseBuff(run, { buffId, replace }, run.cursor.wave);
}

// ---------- Views ----------

const buffView = (b) => {
  const d = getBuff(b.id ?? b);
  return { id: d.id, name: d.name, text: d.text, icon: d.icon, rarity: d.rarity, fromWave: b.fromWave };
};

/** What the browser needs to play back the Run from now on. */
export function runView(run, now) {
  const tick = runTickAt(run, now);
  const cur = currentWave(run, tick);
  const current = cur
    ? { wave: cur.wave, startTick: cur.startTick, startState: cur.startState, reviveUsed: cur.reviveUsed }
    : { wave: run.cursor.wave, startTick: run.cursor.tick, startState: run.cursor.state, reviveUsed: run.cursor.reviveUsed };
  return {
    id: run.id,
    seed: run.seed,
    startWave: run.startWave,
    team: run.team,
    bestAtStart: run.bestAtStart,
    speed: currentSpeed(run),
    tick,
    current,
    credited: run.credited,
    buffs: run.buffs,
    held: heldBuffs(run.buffs).map(buffView),
    offer: run.offer ? { wave: run.offer.wave, choices: run.offer.choices.map(buffView) } : null,
    autoPicks: (run.autoPicks ?? []).map((p) => ({ wave: p.wave, buff: buffView(p.buffId) })),
    paused: run.paused,
    ended: run.ended,
    endWave: run.endWave,
    totals: { gold: run.totals.gold, weapons: run.totals.items.filter((i) => i.slot === 'weapon').length, armors: run.totals.items.filter((i) => i.slot === 'armor').length },
  };
}

/** Stat changes that wait for the next Run (⏳, UI 2.5): current stats vs the Run snapshot. */
function pendingDiff(now, snap) {
  const diff = {};
  for (const k of Object.keys(now)) if (now[k] !== snap[k]) diff[k] = now[k] - snap[k];
  return Object.keys(diff).length ? diff : null;
}

export function playerView(player, now) {
  const items = itemsMap(player);
  const runTeam = new Map((player.run?.team ?? []).map((m) => [m.uid, m]));
  const heroes = player.heroes.map((h) => {
    const stats = heroStats(h, items);
    const snap = runTeam.get(h.uid);
    return {
      ...h,
      stats,
      power: powerScore(stats),
      locked: isHeroLocked(player, h.uid),
      inTeam: player.team.includes(h.uid),
      inRun: inRun(player, h.uid),
      pending: snap ? pendingDiff(stats, snap.stats) : null,
      duplicates: fodderFor(player, h).length,
      expToNext: expToNext(h.level),
      levelCap: levelCap(h),
    };
  });
  const runUids = (player.run?.team ?? []).map((m) => m.uid);
  return {
    id: player.id,
    name: player.name,
    gold: player.gold,
    bestWave: player.bestWave,
    teamSlots: player.teamSlots,
    nextSlot: nextTeamSlot(player.teamSlots),
    slotUnlocks: TEAM_SLOT_UNLOCKS,
    checkpoints: unlockedCheckpoints(player.bestWave),
    latestCheckpoint: unlockedCheckpoints(player.bestWave).at(-1),
    cycles: unlockedCycles(player.bestWave),
    wavesPerMap: WAVES_PER_MAP,
    heroes,
    items: player.items,
    bag: { used: player.items.length, max: player.bagSlots },
    team: player.team,
    teamPending: Boolean(player.run) && (runUids.length !== player.team.length || runUids.some((u, i) => player.team[i] !== u)),
    pity: player.pity,
    auto: player.auto,
    speed: player.speed,
    run: player.run ? runView(player.run, now) : null,
    lastDefeat: player.lastDefeat,
    settings: player.settings,
    serverTime: now,
  };
}
