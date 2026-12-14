import {
  TICK_MS, WAVE_TRANSITION_TICKS, MAX_RUN_REAL_MS, REGEN,
} from '@pwd/shared/constants';
import { simulateWave } from './combat.js';
import { waveInfo } from '../systems/waves.js';
import { waveRewards, emptyLoot, addLoot } from '../systems/rewards.js';

/**
 * An Endless Wave Run. The server owns it: the run is simulated lazily in chunks
 * (only as far as real time has reached) and only per-wave summaries are kept.
 * The browser re-simulates the current wave from `startState` to animate it.
 *
 * team: [{ uid, heroId, class, row, nft, stats }]
 */
export function createRun({ id, team, startWave, seed, now }) {
  return {
    id,
    seed,
    startWave,
    team,
    timing: { startedAt: now, segments: [{ at: now, speed: 1 }], stoppedAt: null },
    waves: [], // { wave, startTick, ticks, cleared, loot?, startState? }
    cursor: { wave: startWave, tick: 0, state: team.map((h) => ({ hp: h.stats.hp })) },
    ended: false, // the simulation has reached the wave where the team falls
    endTick: null,
    endReason: null, // 'wiped' | 'timeout'
  };
}

/** HP recovery after clearing a wave (GDD 4.7). Never above max HP. */
export function applyRegen(team, state, wave) {
  const info = waveInfo(wave);
  const rate = info.isMapBoss ? REGEN.mapBoss : info.isMiniBoss ? REGEN.miniBoss : REGEN.wave;
  return state.map((s, i) => {
    const max = team[i].stats.hp;
    if (s.hp <= 0) return { hp: info.isMapBoss ? Math.round(max * REGEN.mapBossRevive) : 0 };
    return { hp: Math.min(max, Math.round(s.hp + max * rate)) };
  });
}

/** Simulates forward until the wave that contains `untilTick` is known. Mutates `run`. */
export function advanceRun(run, untilTick) {
  while (!run.ended && run.cursor.tick <= untilTick) {
    const { wave, tick, state } = run.cursor;
    const sim = simulateWave({ team: run.team, teamState: state, wave, seed: run.seed });
    const summary = { wave, startTick: tick, ticks: sim.ticks, cleared: sim.cleared, startState: state };
    if (sim.cleared) {
      summary.loot = waveRewards({ wave, seed: run.seed, team: run.team });
      run.cursor = { wave: wave + 1, tick: tick + sim.ticks + WAVE_TRANSITION_TICKS, state: applyRegen(run.team, sim.teamState, wave) };
    } else {
      run.ended = true;
      run.endTick = tick + sim.ticks;
      run.endReason = sim.timedOut ? 'timeout' : 'wiped';
    }
    run.waves.push(summary);
    // Keep start states only for the last few waves (enough for playback).
    if (run.waves.length > 3) delete run.waves[run.waves.length - 4].startState;
  }
  return run;
}

/** Real time -> simulation ticks, honouring speed changes, the stop button and the idle cap. */
export function runTickAt(run, now) {
  const { startedAt, segments, stoppedAt } = run.timing;
  const end = Math.min(now, startedAt + MAX_RUN_REAL_MS, stoppedAt ?? Infinity);
  let ticks = 0;
  segments.forEach((seg, i) => {
    const segEnd = Math.min(segments[i + 1]?.at ?? Infinity, end);
    if (segEnd > seg.at) ticks += ((segEnd - seg.at) / TICK_MS) * seg.speed;
  });
  return Math.floor(ticks);
}

export const currentSpeed = (run) => run.timing.segments[run.timing.segments.length - 1].speed;

export function setRunSpeed(run, speed, now) {
  run.timing.segments.push({ at: now, speed });
  return run;
}

/**
 * Where the run stands at `now`: current wave, loot so far, finished or not.
 * Calls advanceRun, so the run may grow.
 */
export function runStatus(run, now) {
  const tick = runTickAt(run, now);
  advanceRun(run, tick);
  const finishedByWipe = run.ended && tick >= run.endTick;
  const finishedByTime = now - run.timing.startedAt >= MAX_RUN_REAL_MS;
  const finished = finishedByWipe || finishedByTime || run.timing.stoppedAt !== null;
  const doneTick = finishedByWipe ? run.endTick : tick;

  const loot = emptyLoot();
  let cleared = 0;
  let current = run.waves[0];
  for (const w of run.waves) {
    if (w.startTick <= tick) current = w;
    if (w.cleared && w.startTick + w.ticks <= doneTick) {
      addLoot(loot, w.loot);
      cleared += 1;
    }
  }
  const lastCleared = cleared ? run.startWave + cleared - 1 : null;
  return {
    tick,
    finished,
    endReason: finishedByWipe ? run.endReason : finishedByTime ? 'idle-cap' : run.timing.stoppedAt ? 'stopped' : null,
    currentWave: current.wave,
    current,
    wavesCleared: cleared,
    lastClearedWave: lastCleared,
    loot,
  };
}
