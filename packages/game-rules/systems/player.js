import {
  STARTING_GOLD, SUMMON_COST, BAG_START_SLOTS, ITEM_GOLD_VALUE, RUN_RESTART_MS, HEARTBEAT_TIMEOUT_MS,
  TEAM_SLOT_UNLOCKS, START_TEAM_SLOTS, MAP_COUNT, BOSS_STAGE, ITEM_SLOTS, isNftRarity, GAME_SPEED, RARITIES,
} from '@pwd/shared/constants';
import { randomId, hashSeed } from '@pwd/shared/utils';
import { STARTER_HEROES, getHeroDef, CLASS_INFO } from '../data/heroes.js';
import { MAPS } from '../data/maps.js';
import { emptyEquip } from '../data/items.js';
import { heroStats, powerScore } from './stats.js';
import { nextTeamSlot, addExp, expToNext, levelCap } from './progression.js';
import { rollSummon } from './gacha.js';
import { isHeroLocked, inRun, fodderFor } from './blacksmith.js';
import {
  createRun, advanceRun, takeFinishedLoot, runTickAt, timeAtTick, currentWave, pauseRun, resumeRun,
} from '../engine/run.js';
import { fail } from './errors.js';

export { GameError } from './errors.js';

// v5.0 saves: 5 maps × 10 stages. Older saves (Endless Wave) are migrated in syncPlayer.
export const SAVE_VERSION = 5;

export const newHero = (heroId, now) => ({
  uid: randomId('h'), heroId, level: 1, exp: 0, plus: 0,
  equip: emptyEquip(), isNew: true, obtainedAt: now,
});

export function createPlayer({ id, name, now }) {
  // ❓ GDD 11.1: the 3 starter heroes are tied to the account (Common/Uncommon are not sellable anyway).
  const heroes = STARTER_HEROES.map((heroId) => ({ ...newHero(heroId, now), isNew: false }));
  return {
    v: SAVE_VERSION,
    id,
    name,
    createdAt: now,
    gold: STARTING_GOLD,
    heroes,
    items: [],
    bagSlots: BAG_START_SLOTS,
    teamSlots: START_TEAM_SLOTS,
    team: heroes.map((h) => h.uid),
    pity: 0,
    map: { index: 0, nightmare: false }, // where the team farms now (GDD v5.0 3)
    cleared: {}, // mapId -> { normal: true, nightmare: true } — Stage 10 beaten (opens that map's Nightmare)
    run: null,
    lastSummary: null, // farm summary of the last finished Run (UI v5.0 2.8)
    lastSeen: now,
    stats: { runs: 0, summons: 0, defeats: 0, clears: 0, itemsToGold: 0 },
    settings: { sound: true, graphics: 'high' },
  };
}

const itemsMap = (player) => new Map(player.items.map((i) => [i.uid, i]));

/** Team snapshot for a new Run: stats are locked until the Run ends (GDD v5.0 4.1). */
function snapshotTeam(player) {
  const items = itemsMap(player);
  return player.team.map((uid) => {
    const h = player.heroes.find((x) => x.uid === uid);
    if (!h) return null;
    const def = getHeroDef(h.heroId);
    return { uid: h.uid, heroId: h.heroId, class: def.class, row: CLASS_INFO[def.class].row, level: h.level, plus: h.plus, stats: heroStats(h, items) };
  }).filter(Boolean);
}

function beginRun(player, { seed, runId, now }) {
  if (!player.team.length) fail('EMPTY_TEAM', 'No team set up yet');
  player.run = createRun({ id: runId, team: snapshotTeam(player), mapIndex: player.map.index, nightmare: player.map.nightmare, seed, now });
  player.stats.runs += 1;
  return player.run;
}

/** Puts finished-stage loot into the account at once (GDD 4.5). A full Bag turns new items into Gold. */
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
      if (hero) addExp(hero, loot.exp); // ❓ GDD 11.4: the new level counts from the next Run
    }
  }
  // Stage 10 of a map beaten: that map's Nightmare opens (GDD v5.0 3.2).
  if (lastCleared === BOSS_STAGE) {
    const id = MAPS[run.mapIndex].id;
    player.cleared[id] = { ...player.cleared[id], [run.nightmare ? 'nightmare' : 'normal']: true };
  }
}

/** Ends the Run and keeps its farm summary (UI v5.0 2.8). */
function endRun(player, reason, at) {
  const run = player.run;
  const items = run.totals.items;
  player.lastSummary = {
    runId: run.id,
    reason, // 'cleared' | 'wiped' | 'switch'
    mapIndex: run.mapIndex,
    nightmare: run.nightmare,
    stage: run.endWave ?? currentWave(run, runTickAt(run, at))?.wave ?? 1,
    gold: run.totals.gold,
    exp: run.totals.exp,
    items: items.map((i) => ({ slot: i.slot, kind: i.kind, rarity: i.rarity })),
    at,
  };
  if (reason === 'wiped') player.stats.defeats += 1;
  if (reason === 'cleared') player.stats.clears += 1;
  player.run = null;
}

/** Saves from before v5.0: 2 item slots → 5, Endless Wave runs dropped, Best Wave forgotten. */
function migrate(player) {
  if (player.v >= SAVE_VERSION) return;
  for (const it of player.items) if (it.slot === 'armor') { it.slot = 'shirt'; it.kind = 'shirt'; }
  for (const h of player.heroes) {
    const old = h.equip ?? {};
    h.equip = { ...emptyEquip(), weapon: old.weapon ?? null, shirt: old.shirt ?? old.armor ?? null };
    for (const slot of ITEM_SLOTS) if (h.equip[slot] === undefined) h.equip[slot] = null;
  }
  player.map ??= { index: 0, nightmare: false };
  player.cleared ??= {};
  player.bagSlots = Math.max(player.bagSlots ?? 0, BAG_START_SLOTS);
  player.stats = { clears: 0, ...player.stats };
  player.teamSlots ??= Math.max(START_TEAM_SLOTS, Math.min(player.team.length, 8));
  delete player.bestWave; delete player.lastDefeat; delete player.lastAway; delete player.auto; delete player.speed;
  player.run = null;
  player.v = SAVE_VERSION;
}

/**
 * Brings the player up to `now`: simulates the Run, credits loot and, when a Run ends (Stage 10 cleared or
 * the team wiped), keeps the farm summary and starts Stage 1 of the same map again (GDD v5.0 4.1).
 * Switching tabs does not pause; a closed page does (pagehide → pause, or no heartbeat for HEARTBEAT_TIMEOUT_MS).
 * Call before every read or action. Mutates player.
 */
export function syncPlayer(player, now) {
  migrate(player);
  const prevSeen = player.lastSeen ?? now;
  const lostAt = now - prevSeen > HEARTBEAT_TIMEOUT_MS ? prevSeen + HEARTBEAT_TIMEOUT_MS : null;

  for (let guard = 0; guard < 200 && player.run; guard += 1) {
    const run = player.run;
    if (lostAt !== null && !run.paused) pauseRun(run, lostAt);
    const tick = runTickAt(run, now);
    advanceRun(run, tick);
    creditLoot(player, run, tick);
    if (!run.ended) break;
    const endAt = timeAtTick(run, run.endTick);
    if (now < endAt) break;
    endRun(player, run.endReason, endAt);
    const at = endAt + RUN_RESTART_MS;
    beginRun(player, { seed: hashSeed(run.seed, player.stats.runs), runId: randomId('r'), now: at });
    // The page was closed while this Run was ending: the next Run waits too.
    const closedAt = run.paused?.at ?? (lostAt !== null ? lostAt : null);
    if (closedAt !== null) pauseRun(player.run, Math.max(at, closedAt));
  }

  player.lastSeen = now;
  if (!player.run && player.team.length) {
    beginRun(player, { seed: hashSeed(Math.floor(now / 1000), player.stats.runs, 99), runId: randomId('r'), now });
  }
  return player;
}

/** The page was closed (pagehide): the Run stops (no offline farming, GDD v5.0 4.1). */
export function pausePlayerRun(player, now) {
  if (player.run) pauseRun(player.run, now); // also while a Run is ending: the restart waits too
}

/** The page is open again: the Run goes on from where it stopped. */
export function resumePlayerRun(player, now) {
  if (player.run) resumeRun(player.run, now);
}

// ---------- Team ----------

/** Team changes are allowed during a Run and take effect in the next Run (Stage 1 or a map switch, GDD 4.1). */
export function setTeam(player, heroUids) {
  const unique = [...new Set(heroUids)];
  if (unique.length === 0) fail('EMPTY_TEAM', 'The team needs at least 1 hero');
  const slots = player.teamSlots;
  if (unique.length > slots) fail('TEAM_FULL', `The team holds at most ${slots} heroes`);
  unique.forEach((uid) => { if (!player.heroes.some((h) => h.uid === uid)) fail('HERO_NOT_FOUND', 'Hero not found', 404); });
  player.team = unique;
}

/** Buy the next team slot with Gold only (GDD v5.0 4.4, Blacksmith > Team Slots). */
export function buyTeamSlot(player) {
  const next = nextTeamSlot(player.teamSlots);
  if (!next) fail('TEAM_MAX', 'All 8 team slots are unlocked');
  if (player.gold < next.cost) fail('NO_GOLD', 'Not enough Gold');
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

/** Summon with Gold only (GDD 5.1). Epic+ heroes are NFTs (GDD v5.0 6). */
export function summon(player, { count }, rng, now) {
  const cost = SUMMON_COST[count];
  if (player.gold < cost) fail('NOT_ENOUGH_GOLD', 'Not enough Gold');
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

/** Is Nightmare open on this map? (its Normal Stage 10 was beaten, GDD v5.0 3.2) */
export const nightmareOpen = (player, mapIndex) => Boolean(player.cleared?.[MAPS[mapIndex].id]?.normal);

/**
 * [▶ Farm Here] (GDD v5.0 4.1): switch map / mode at once, free, always from Stage 1 with full HP.
 * The current Run ends (its farm so far is kept and summarised).
 */
export function startRun(player, { mapIndex, nightmare = false }, { now, seed, runId }) {
  if (mapIndex < 0 || mapIndex >= MAP_COUNT) fail('BAD_MAP', 'Map not found');
  if (nightmare && !nightmareOpen(player, mapIndex)) fail('NIGHTMARE_LOCKED', 'Clear Normal Stage 10 of this map first');
  if (player.run) endRun(player, 'switch', now);
  player.map = { index: mapIndex, nightmare: Boolean(nightmare) };
  return beginRun(player, { seed, runId, now });
}

// ---------- Views ----------

/** What the browser needs to play back the Run from now on. */
export function runView(run, now) {
  const tick = runTickAt(run, now);
  const cur = currentWave(run, tick);
  const current = cur
    ? { wave: cur.wave, startTick: cur.startTick, startState: cur.startState }
    : { wave: run.cursor.wave, startTick: run.cursor.tick, startState: run.cursor.state };
  const items = run.totals.items;
  return {
    id: run.id,
    seed: run.seed,
    mapIndex: run.mapIndex,
    nightmare: run.nightmare,
    team: run.team,
    speed: run.paused ? 0 : GAME_SPEED,
    tick,
    current,
    credited: run.credited,
    paused: run.paused,
    ended: run.ended,
    endReason: run.endReason,
    endWave: run.endWave,
    totals: { gold: run.totals.gold, exp: run.totals.exp, items: items.length, best: items.reduce((b, i) => (RARITIES.indexOf(i.rarity) > RARITIES.indexOf(b) ? i.rarity : b), 'common') },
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
      nft: isNftRarity(getHeroDef(h.heroId).rarity),
      expToNext: expToNext(h.level),
      levelCap: levelCap(h),
    };
  });
  const runUids = (player.run?.team ?? []).map((m) => m.uid);
  return {
    id: player.id,
    name: player.name,
    gold: player.gold,
    teamSlots: player.teamSlots,
    nextSlot: nextTeamSlot(player.teamSlots),
    slotUnlocks: TEAM_SLOT_UNLOCKS,
    map: player.map,
    cleared: player.cleared,
    nightmareOpen: MAPS.map((_, i) => nightmareOpen(player, i)),
    heroes,
    items: player.items.map((i) => ({ ...i, nft: isNftRarity(i.rarity) })),
    bag: { used: player.items.length, max: player.bagSlots },
    team: player.team,
    teamPending: Boolean(player.run) && (runUids.length !== player.team.length || runUids.some((u, i) => player.team[i] !== u)),
    pity: player.pity,
    run: player.run ? runView(player.run, now) : null,
    lastSummary: player.lastSummary,
    stats: player.stats,
    settings: player.settings,
    serverTime: now,
  };
}
