import { TICK_MS, WAVE_TRANSITION_TICKS, REGEN, GAME_SPEED, BOSS_STAGE } from '@pwd/shared/constants';
import { simulateWave, resurrectionCharges } from './combat.js';
import { stageInfo } from '../systems/waves.js';
import { stageRewards, emptyLoot, addLoot } from '../systems/rewards.js';

/**
 * One Run (GDD v5.0 4.1): Stage 1 → 10 of one map, in Normal or Nightmare. It ends when the Map Boss of
 * Stage 10 falls ('cleared') or our whole team falls ('wiped'); the player then starts Stage 1 again at once.
 * The server owns it and simulates lazily (only as far as real time has reached); the browser re-simulates
 * the current stage from `startState` to animate it. Speed is locked at 1.5x (GAME_SPEED); the timing runs
 * at 0 while paused (the page was closed).
 *
 * team: [{ uid, heroId, class, row, level, plus, stats }]   locked at the start of the Run
 */
export function createRun({ id, team, mapIndex = 0, nightmare = false, seed, now }) {
  return {
    id,
    seed,
    mapIndex,
    nightmare: Boolean(nightmare),
    team,
    timing: { startedAt: now, segments: [{ at: now, speed: GAME_SPEED }] },
    paused: null, // { at, stage } while the page is closed
    waves: [], // { wave, startTick, ticks, cleared, loot?, startState } — `wave` = stage number 1..10
    cursor: { wave: 1, tick: 0, state: team.map((h) => ({ hp: h.stats.hp, res: resurrectionCharges(h), died: 0 })) },
    credited: 0, // last stage whose loot is already in the player's account
    totals: emptyLoot(), // everything credited during this Run (for the farm summary)
    ended: false, // the simulation has reached the end of the Run
    endReason: null, // 'cleared' (Stage 10 boss down) | 'wiped'
    endTick: null,
    endWave: null,
  };
}

/** HP recovery after clearing a stage (GDD v5.0 4.3): +5%, Mini-Boss +15%. The fallen stay down. */
export function applyRegen(team, state, ctx, stage) {
  const info = stageInfo(ctx, stage);
  const rate = info.isMiniBoss ? REGEN.miniBoss : REGEN.stage;
  return state.map((s, i) => {
    const max = team[i].stats.hp;
    if (s.hp <= 0) return { ...s, hp: 0 };
    return { ...s, hp: Math.min(max, Math.round(s.hp + max * rate)) };
  });
}

/** Simulates one stage from a cursor; returns the summary and the next cursor (null when the Run ends). */
export function stepWave(run, cursor, record = false) {
  const sim = simulateWave({ team: run.team, teamState: cursor.state, ctx: run, stage: cursor.wave, seed: run.seed, record });
  const summary = { wave: cursor.wave, startTick: cursor.tick, ticks: sim.ticks, cleared: sim.cleared, startState: cursor.state };
  if (!sim.cleared) return { summary, sim, next: null };
  summary.loot = stageRewards({ ctx: run, stage: cursor.wave, seed: run.seed });
  if (cursor.wave >= BOSS_STAGE) return { summary, sim, next: null };
  const next = {
    wave: cursor.wave + 1,
    tick: cursor.tick + sim.ticks + WAVE_TRANSITION_TICKS,
    state: applyRegen(run.team, sim.teamState, run, cursor.wave),
  };
  return { summary, sim, next };
}

/** Simulates forward until the stage that contains `untilTick` is known. Mutates `run`. */
export function advanceRun(run, untilTick) {
  while (!run.ended && run.cursor.tick <= untilTick) {
    const { summary, next } = stepWave(run, run.cursor);
    run.waves.push(summary);
    if (next) {
      run.cursor = next;
    } else {
      run.ended = true;
      run.endReason = summary.cleared ? 'cleared' : 'wiped';
      run.endTick = summary.startTick + summary.ticks;
      run.endWave = summary.wave;
    }
  }
  return run;
}

/**
 * Loot of stages that finished by `tick` and were not credited yet (into the account at once).
 * Marks them credited and drops old summaries. Returns { loot, lastCleared }.
 */
export function takeFinishedLoot(run, tick) {
  const loot = emptyLoot();
  let lastCleared = null;
  for (const w of run.waves) {
    if (w.wave <= run.credited || !w.cleared || w.startTick + w.ticks > tick) continue;
    addLoot(loot, w.loot);
    run.credited = w.wave;
    lastCleared = w.wave;
  }
  addLoot(run.totals, loot);
  while (run.waves.length > 3 && run.waves[0].wave <= run.credited) run.waves.shift();
  return { loot, lastCleared };
}

/** Real time -> simulation ticks, honouring pauses. */
export function runTickAt(run, now) {
  const { segments } = run.timing;
  let ticks = 0;
  segments.forEach((seg, i) => {
    const segEnd = Math.min(segments[i + 1]?.at ?? Infinity, now);
    if (segEnd > seg.at) ticks += ((segEnd - seg.at) / TICK_MS) * seg.speed;
  });
  return Math.floor(ticks);
}

/** Simulation tick -> real time (inverse of runTickAt). Infinity if the Run is paused before it. */
export function timeAtTick(run, tick) {
  const { segments } = run.timing;
  let ticks = 0;
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    const segTicks = segments[i + 1] ? ((segments[i + 1].at - seg.at) / TICK_MS) * seg.speed : Infinity;
    if (seg.speed === 0) { if (!segments[i + 1]) return Infinity; continue; }
    if (ticks + segTicks >= tick) return seg.at + ((tick - ticks) / seg.speed) * TICK_MS;
    ticks += segTicks;
  }
  return segments.at(-1).at;
}

function pushSegment(run, at, speed) {
  const last = run.timing.segments.at(-1);
  if (last.speed === speed) return;
  if (last.at >= at) { last.speed = speed; return; }
  run.timing.segments.push({ at, speed });
}

/** Freezes the Run at `at` (page closed / heartbeat lost). HP and the stage stay as they are. */
export function pauseRun(run, at) {
  if (run.paused) return run;
  const when = Math.max(at, run.timing.segments.at(-1).at);
  pushSegment(run, when, 0);
  run.paused = { at: when, stage: currentWave(run, runTickAt(run, when))?.wave ?? run.cursor.wave };
  return run;
}

/** Back on the page: the Run goes on from the same tick of the same stage. */
export function resumeRun(run, now) {
  if (!run.paused) return run;
  run.paused = null;
  pushSegment(run, now, GAME_SPEED);
  return run;
}

/** The stage on screen at `tick` (the latest one that has started). */
export function currentWave(run, tick) {
  let current = run.waves[0] ?? null;
  for (const w of run.waves) if (w.startTick <= tick) current = w;
  return current;
}
