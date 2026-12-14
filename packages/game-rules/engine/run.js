import { PROTOTYPE, OFFLINE_CAP_MS } from '@pwd/shared/constants';
import { simulateBattle } from './combat.js';
import { computeHero, teamFarmBonus } from '../systems/stats.js';
import { battleRewards, emptyLoot, addLoot } from '../systems/rewards.js';
import { gainExp } from '../systems/heroes.js';
import { MAX_STAGE } from '../systems/stages.js';

/**
 * A progression run (GDD 2 / 6.1): the deployed team fights Stage after Stage.
 * Victory → rewards, move to the next Stage. Defeat → no rewards, retry the same Stage.
 * The server simulates lazily (only up to "now") and keeps at most the battle in progress;
 * the browser replays the same battles with the same code.
 *
 * team: [{ uid, heroId, star, level, exp, items: [item snapshots] }]
 */
export function createRun({ id, team, startStage, seed, now }) {
  const levels = team.map((h) => ({ heroId: h.heroId, level: h.level, exp: h.exp }));
  return {
    id,
    seed,
    startStage,
    team: team.map(({ uid, heroId, star, items }) => ({ uid, heroId, star, items })),
    timing: { segments: [{ at: now, speed: 1 }], lastSeen: now },
    next: { index: 0, stage: startStage, attempt: 0, startTick: 0, levels },
    battles: [], // simulated but not finished yet (normally the one in progress)
    credited: { index: 0, levels }, // state after the last finished battle
    pending: emptyLoot(), // finished but not collected
    highestCleared: 0,
    recent: [], // last finished battles, for the UI log
    stopAt: null,
  };
}

/** Units for a battle from the run snapshot and the levels at that battle. */
export function runUnits(run, levels) {
  return run.team.map((h, i) => ({ uid: h.uid, ...computeHero({ heroId: h.heroId, star: h.star, level: levels[i].level, items: h.items }) }));
}

/** What comes after a finished battle (shared by server and browser). */
export function afterBattle(params, result, loot) {
  const end = params.startTick + result.ticks;
  if (result.victory) {
    return {
      index: params.index + 1,
      stage: Math.min(params.stage + 1, MAX_STAGE), // at the last Stage it is replayed
      attempt: 0,
      startTick: end + PROTOTYPE.STAGE_TRANSITION_TICKS,
      levels: params.levels.map((l) => gainExp(l, loot.exp)), // equal EXP to everyone deployed (GDD 7.2)
    };
  }
  return { ...params, index: params.index + 1, attempt: params.attempt + 1, startTick: end + PROTOTYPE.RETRY_DELAY_TICKS };
}

/** Simulates one battle and its rewards. */
export function playBattle(run, params, record = false) {
  const units = runUnits(run, params.levels);
  const result = simulateBattle({ team: units, stage: params.stage, seed: run.seed, attempt: params.attempt, record });
  const loot = result.victory ? battleRewards({ stage: params.stage, seed: run.seed, index: params.index, bonus: teamFarmBonus(units) }) : null;
  return { units, result, loot };
}

// ---------- Time ----------

/** Real time → simulation ticks, honouring speed changes and pauses. */
export function runTickAt(run, now) {
  const segs = run.timing.segments;
  let ticks = 0;
  segs.forEach((seg, i) => {
    const segEnd = Math.min(segs[i + 1]?.at ?? Infinity, now);
    if (segEnd > seg.at) ticks += ((segEnd - seg.at) / PROTOTYPE.TICK_MS) * seg.speed;
  });
  return Math.floor(ticks);
}

export const currentSpeed = (run) => run.timing.segments.findLast((s) => s.speed > 0)?.speed ?? 1;

/**
 * Called whenever the player is seen. If they were away longer than the offline cap,
 * the run paused at lastSeen + 8 h and resumes now (GDD 2.2).
 */
export function touchRun(run, now) {
  const { lastSeen } = run.timing;
  if (now - lastSeen > OFFLINE_CAP_MS) {
    const speed = currentSpeed(run);
    run.timing.segments.push({ at: lastSeen + OFFLINE_CAP_MS, speed: 0 }, { at: now, speed });
  }
  run.timing.lastSeen = now;
  return run;
}

export function setRunSpeed(run, speed, now) {
  touchRun(run, now);
  run.timing.segments.push({ at: now, speed });
}

// ---------- Simulation ----------

/** Simulate battles that have started by `tick`, credit the ones that finished. Mutates run. */
export function advanceRun(run, tick) {
  while (run.next.startTick <= tick && (run.stopAt === null || run.next.startTick < run.stopAt)) {
    const params = run.next;
    const { result, loot } = playBattle(run, params);
    run.battles.push({ ...params, ticks: result.ticks, end: params.startTick + result.ticks, victory: result.victory, loot });
    run.next = afterBattle(params, result, loot);
  }
  while (run.battles.length && run.battles[0].end <= tick) {
    const b = run.battles.shift();
    if (b.victory) {
      addLoot(run.pending, b.loot);
      run.pending.victories += 1;
      run.highestCleared = Math.max(run.highestCleared, b.stage);
    } else {
      run.pending.defeats += 1;
    }
    run.credited = { index: b.index + 1, levels: b.victory ? b.levels.map((l) => gainExp(l, b.loot.exp)) : b.levels };
    run.recent.unshift({ stage: b.stage, attempt: b.attempt, victory: b.victory, gold: b.loot?.gold ?? 0, items: b.loot?.items.length ?? 0 });
    run.recent.length = Math.min(run.recent.length, 12);
  }
  return run;
}

/** Stop after the Stage in progress finishes (GDD 2.1). */
export function requestStop(run, now) {
  touchRun(run, now);
  const tick = runTickAt(run, now);
  advanceRun(run, tick);
  const inProgress = run.battles.find((b) => b.startTick <= tick && b.end > tick);
  run.stopAt = inProgress ? inProgress.end : tick;
}

/** Where the run is at `now`. */
export function runStatus(run, now) {
  const tick = runTickAt(run, now);
  advanceRun(run, tick);
  const finished = run.stopAt !== null && tick >= run.stopAt;
  // The battle on screen: the earliest one not finished yet, else the next one to start.
  const current = run.battles[0] ?? run.next;
  return { tick, finished, current };
}
