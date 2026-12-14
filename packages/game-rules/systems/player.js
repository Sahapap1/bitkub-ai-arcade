import { PROTOTYPE, TEAM_MAX_SLOTS, MAX_STARS } from '@pwd/shared/constants';
import { randomId } from '@pwd/shared/utils';
import { STARTER_HEROES, getHeroDef } from '../data/heroes.js';
import { computeHero, powerScore, teamFarmBonus } from './stats.js';
import { stageUnlocked, MAX_STAGE } from './stages.js';
import { levelCap, maxStar } from './heroes.js';
import { rollSummon } from './gacha.js';
import { isHeroLocked, findHero, equippedItems } from './equipment.js';
import { createRun, runStatus, requestStop, setRunSpeed, touchRun, currentSpeed, runUnits } from '../engine/run.js';
import { fail } from './errors.js';

export { GameError } from './errors.js';

export const newHero = (heroId, now) => ({
  uid: randomId('h'), heroId, level: 1, exp: 0, star: 1,
  equip: { weapon: null, armor: null, helmet: null, gloves: null, boots: null, accessory: null },
  isNew: true, obtainedAt: now,
});

export function createPlayer({ id, name, now }) {
  const heroes = STARTER_HEROES.map((heroId) => ({ ...newHero(heroId, now), isNew: false }));
  return {
    id, name, createdAt: now,
    gold: PROTOTYPE.STARTING_GOLD,
    heroes,
    items: [],
    team: heroes.map((h) => h.uid),
    highestStage: 0,
    run: null,
    lastResult: null,
    stats: { runs: 0, summons: 0, victories: 0, defeats: 0 },
    settings: { sound: true, graphics: 'high' },
  };
}

/** Team capacity 3 → 12. Unlock rule is the GDD's open question (12.1); placeholder = by Stage. */
export const teamSlotsFor = (highestStage) => PROTOTYPE.TEAM_SLOT_UNLOCKS.filter((u) => highestStage >= u.stage).at(-1).slots;
export const nextSlotUnlock = (highestStage) => PROTOTYPE.TEAM_SLOT_UNLOCKS.find((u) => highestStage < u.stage) ?? null;

// ---------- Team ----------

export function setTeam(player, heroUids) {
  if (player.run) fail('RUN_ACTIVE', 'หยุด Run ก่อนเปลี่ยนทีม');
  const unique = [...new Set(heroUids)];
  if (!unique.length) fail('EMPTY_TEAM', 'ต้องมีฮีโร่ในทีมอย่างน้อย 1 ตัว');
  const slots = teamSlotsFor(player.highestStage);
  if (unique.length > Math.min(slots, TEAM_MAX_SLOTS)) fail('TEAM_FULL', `ทีมมีได้สูงสุด ${slots} ตัว`);
  unique.forEach((uid) => findHero(player, uid));
  player.team = unique; // order = position in the 2×6 grid (presentation only, GDD 4.2)
}

export function markHeroesSeen(player) {
  player.heroes.forEach((h) => { h.isNew = false; });
}

// ---------- Heroes ----------

export function summon(player, { count }, rng, now) {
  const cost = PROTOTYPE.SUMMON_COST[count];
  if (player.gold < cost) fail('NOT_ENOUGH_GOLD', 'Gold ไม่พอ');
  player.gold -= cost;
  const owned = new Set(player.heroes.map((h) => h.heroId));
  const heroes = rollSummon(rng, count).map((heroId) => {
    const h = newHero(heroId, now);
    const duplicate = owned.has(heroId);
    owned.add(heroId);
    player.heroes.push(h);
    return { ...h, duplicate };
  });
  player.stats.summons += count;
  return { heroes };
}

/** Duplicates of a hero that could be used for its Star Upgrade. */
export function duplicatesOf(player, hero) {
  return player.heroes.filter((h) => h.uid !== hero.uid && h.heroId === hero.heroId && !isHeroLocked(player, h.uid));
}

/** Star Upgrade with duplicates (GDD 3.6). Duplicates' equipment returns to the inventory. */
export function starUpgrade(player, { targetUid, fodderUids }) {
  const target = findHero(player, targetUid);
  if (isHeroLocked(player, targetUid)) fail('HERO_LOCKED', 'ฮีโร่อยู่ใน Run');
  if (target.star >= maxStar(target.heroId)) fail('MAX_STAR', getHeroDef(target.heroId).rarity === 'common' ? 'Common อัป Star ไม่ได้' : 'Star สูงสุดแล้ว');
  const need = PROTOTYPE.starUpgradeDuplicates(target.star);
  const fodder = [...new Set(fodderUids)].map((uid) => findHero(player, uid));
  if (fodder.length !== need) fail('BAD_FODDER', `ต้องใช้ตัวซ้ำ ${need} ตัว`);
  fodder.forEach((f) => {
    if (f.uid === target.uid || f.heroId !== target.heroId) fail('BAD_FODDER', 'ต้องเป็นฮีโร่ตัวเดียวกัน');
    if (isHeroLocked(player, f.uid)) fail('HERO_LOCKED', 'ตัวซ้ำอยู่ใน Run');
  });
  const burn = new Set(fodder.map((f) => f.uid));
  player.heroes = player.heroes.filter((h) => !burn.has(h.uid));
  player.team = player.team.filter((uid) => !burn.has(uid));
  target.star += 1;
  return { star: target.star, used: fodder.length };
}

// ---------- Runs ----------

export function startRun(player, { stage }, { now, seed, runId }) {
  if (player.run) fail('RUN_ACTIVE', 'มี Run กำลังเล่นอยู่');
  if (!stageUnlocked(stage, player.highestStage)) fail('STAGE_LOCKED', 'Stage นี้ยังไม่ปลดล็อก');
  if (!player.team.length) fail('EMPTY_TEAM', 'ยังไม่ได้จัดทีม');
  const team = player.team.map((uid) => {
    const h = findHero(player, uid);
    return { uid, heroId: h.heroId, star: h.star, level: h.level, exp: h.exp, items: equippedItems(player, h).map((i) => ({ ...i })) };
  });
  player.run = createRun({ id: runId, team, startStage: stage, seed, now });
  player.stats.runs += 1;
  return player.run;
}

const requireRun = (player) => player.run ?? fail('NO_RUN', 'ไม่มี Run');

export function changeRunSpeed(player, speed, now) {
  setRunSpeed(requireRun(player), speed, now);
}

export function stopRun(player, now) {
  const run = requireRun(player);
  if (run.stopAt === null) requestStop(run, now);
}

/**
 * Moves finished-battle rewards into the account (Gold, Equipment, Hero EXP/levels).
 * The run keeps going unless it has finished stopping, in which case it ends here.
 */
export function collectRun(player, now) {
  const run = requireRun(player);
  touchRun(run, now);
  const { finished } = runStatus(run, now);
  const loot = run.pending;
  player.gold += loot.gold;
  player.items.push(...loot.items.map((i) => ({ ...i, obtainedAt: now })));
  run.credited.levels.forEach((l, i) => {
    const hero = player.heroes.find((h) => h.uid === run.team[i].uid);
    if (hero) { hero.level = l.level; hero.exp = l.exp; }
  });
  const before = player.highestStage;
  player.highestStage = Math.max(player.highestStage, run.highestCleared);
  player.stats.victories += loot.victories;
  player.stats.defeats += loot.defeats;
  const summary = {
    gold: loot.gold, exp: loot.exp, items: loot.items, victories: loot.victories, defeats: loot.defeats,
    newHighest: player.highestStage > before ? player.highestStage : null,
    newSlots: teamSlotsFor(player.highestStage) > teamSlotsFor(before) ? teamSlotsFor(player.highestStage) : null,
    ended: finished,
    at: now,
  };
  run.pending = { gold: 0, exp: 0, items: [], victories: 0, defeats: 0 };
  if (finished) {
    player.run = null;
    player.lastResult = summary;
  }
  return summary;
}

// ---------- Views ----------

export function runView(run, now) {
  const s = runStatus(run, now);
  const lootPreview = { ...run.pending, items: run.pending.items.map(({ uid, slot, kind, rarity, area, set }) => ({ uid, slot, kind, rarity, area, set })) };
  return {
    id: run.id,
    seed: run.seed,
    team: run.team,
    speed: currentSpeed(run),
    tick: s.tick,
    stopAt: run.stopAt,
    finished: s.finished,
    current: { index: s.current.index, stage: s.current.stage, attempt: s.current.attempt, startTick: s.current.startTick, levels: s.current.levels },
    creditedIndex: run.credited.index,
    pending: lootPreview,
    farm: teamFarmBonus(runUnits(run, run.credited.levels)),
    highestCleared: run.highestCleared,
    recent: run.recent,
  };
}

export function playerView(player, now) {
  if (player.run) touchRun(player.run, now);
  const heroes = player.heroes.map((h) => {
    const c = computeHero({ heroId: h.heroId, level: h.level, star: h.star, items: equippedItems(player, h) });
    return {
      ...h,
      stats: c.stats,
      set: c.set,
      power: powerScore(c.stats),
      locked: isHeroLocked(player, h.uid),
      inTeam: player.team.includes(h.uid),
      duplicates: duplicatesOf(player, h).length,
      maxStar: MAX_STARS[getHeroDef(h.heroId).rarity],
      starCost: PROTOTYPE.starUpgradeDuplicates(h.star),
      levelCap: levelCap(h.heroId),
      expToNext: PROTOTYPE.expToNext(h.level),
    };
  });
  return {
    id: player.id,
    name: player.name,
    gold: player.gold,
    highestStage: player.highestStage,
    maxStage: MAX_STAGE,
    teamSlots: teamSlotsFor(player.highestStage),
    nextSlot: nextSlotUnlock(player.highestStage),
    heroes,
    items: player.items,
    team: player.team,
    run: player.run ? runView(player.run, now) : null,
    lastResult: player.lastResult,
    stats: player.stats,
    settings: player.settings,
    serverTime: now,
  };
}
