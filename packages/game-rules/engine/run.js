import { TICK_MS, WAVE_TRANSITION_TICKS, REGEN } from '@pwd/shared/constants';
import { simulateWave, resurrectionCharges } from './combat.js';
import { waveInfo } from '../systems/waves.js';
import { waveRewards, emptyLoot, addLoot } from '../systems/rewards.js';
import { isBuffWave, rollBuffChoices, modsForWave, heldBuffs, autoPickBuff } from '../systems/buffs.js';

/**
 * One Run of the Endless Wave (GDD 4.3): from the start wave until our whole team falls.
 * The server owns it and simulates lazily (only as far as real time has reached);
 * the browser re-simulates the current wave from `startState` to animate it.
 * There is no idle time cap (GDD 5.3) and no wave time limit (GDD 4.1).
 *
 * team: [{ uid, heroId, class, row, level, plus, stats }]   locked at the start (GDD 4.3)
 */
export function createRun({ id, team, startWave, seed, now, speed = 1, bestAtStart = 0, auto = false }) {
  return {
    id,
    seed,
    startWave,
    team,
    bestAtStart,
    timing: { startedAt: now, segments: [{ at: now, speed }] },
    speed, // chosen speed; the timing runs at 0 while paused (GDD v4.1: no offline play)
    paused: null, // { at, wave } while the tab is away
    auto, // AUTO on → buff choices are picked by the Balance rule (GDD v4.0 4.5)
    autoPicks: [], // { wave, buffId } picked by AUTO, for the "AUTO เลือก" toast
    buffs: [], // { id, fromWave, until? } — picked Run Buffs (GDD 4.8)
    offer: null, // { wave, choices: [buffId] } — the open buff choice, if any
    waves: [], // { wave, startTick, ticks, cleared, loot?, startState, revive, reviveUsed }
    cursor: { wave: startWave, tick: 0, state: team.map((h) => ({ hp: h.stats.hp, res: resurrectionCharges(h), died: 0 })), reviveUsed: false },
    credited: startWave - 1, // last wave whose loot is already in the player's account
    totals: emptyLoot(), // everything credited during this Run (for the defeat screen)
    ended: false, // the simulation has reached the wave where the team falls
    endTick: null,
    endWave: null,
  };
}

/** HP recovery after clearing a wave (GDD 4.3), plus the regen buff. The fallen stay down (v4.0: no Map Boss revive). */
export function applyRegen(team, state, wave, regenBonus = 0) {
  const info = waveInfo(wave);
  const rate = (info.isMapBoss ? REGEN.mapBoss : info.isMiniBoss ? REGEN.miniBoss : REGEN.wave) + regenBonus / 100;
  return state.map((s, i) => {
    const max = team[i].stats.hp;
    if (s.hp <= 0) return { ...s, hp: 0 };
    return { ...s, hp: Math.min(max, Math.round(s.hp + max * rate)) };
  });
}

/** Inputs for simulating `wave` from a cursor: buff totals and the one-time revive. */
export function waveInputs(run, cursor) {
  const mods = modsForWave(run.buffs, cursor.wave);
  return { mods, revive: mods.revive > 0 && !cursor.reviveUsed ? mods.revive : 0 };
}

/** Simulates one wave from a cursor; returns the wave summary and the next cursor (or null when the team fell). */
export function stepWave(run, cursor, record = false) {
  const { mods, revive } = waveInputs(run, cursor);
  const sim = simulateWave({ team: run.team, teamState: cursor.state, wave: cursor.wave, seed: run.seed, mods, revive, record });
  const reviveUsed = cursor.reviveUsed || (revive > 0 && sim.revive === 0);
  const summary = { wave: cursor.wave, startTick: cursor.tick, ticks: sim.ticks, cleared: sim.cleared, startState: cursor.state, reviveUsed: cursor.reviveUsed };
  if (!sim.cleared) return { summary, sim, next: null };
  summary.loot = waveRewards({ wave: cursor.wave, seed: run.seed, mods });
  const next = {
    wave: cursor.wave + 1,
    tick: cursor.tick + sim.ticks + WAVE_TRANSITION_TICKS,
    state: applyRegen(run.team, sim.teamState, cursor.wave, mods.regen),
    reviveUsed,
  };
  return { summary, sim, next };
}

/** Simulates forward until the wave that contains `untilTick` is known. Mutates `run`. */
export function advanceRun(run, untilTick) {
  while (!run.ended && run.cursor.tick <= untilTick) {
    const { wave } = run.cursor;
    // A buff choice opens when wave 12, 24, ... starts; an unanswered older one is skipped (❓ GDD 4.8).
    if (isBuffWave(wave) && run.offer?.wave !== wave && !run.autoPicks.some((p) => p.wave === wave)) {
      run.offer = { wave, choices: rollBuffChoices(run.seed, wave, heldBuffs(run.buffs).map((b) => b.id)) };
      // AUTO on: no window, the Balance rule picks at once (GDD v4.0 4.5).
      if (run.auto) {
        const pick = autoPickBuff(run, wave);
        if (pick) run.autoPicks.push({ wave, buffId: pick });
        run.autoPicks = run.autoPicks.slice(-3);
      }
    }
    const { summary, next } = stepWave(run, run.cursor);
    run.waves.push(summary);
    if (next) {
      run.cursor = next;
    } else {
      run.ended = true;
      run.endTick = summary.startTick + summary.ticks;
      run.endWave = summary.wave;
    }
  }
  return run;
}

/**
 * Loot of waves that finished by `tick` and were not credited yet (GDD 4.11: into the Bag at once).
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
  // Keep the last few waves for playback; credited ones before that are no longer needed.
  while (run.waves.length > 3 && run.waves[0].wave <= run.credited) run.waves.shift();
  return { loot, lastCleared };
}

/** Real time -> simulation ticks, honouring speed changes. */
export function runTickAt(run, now) {
  const { segments } = run.timing;
  let ticks = 0;
  segments.forEach((seg, i) => {
    const segEnd = Math.min(segments[i + 1]?.at ?? Infinity, now);
    if (segEnd > seg.at) ticks += ((segEnd - seg.at) / TICK_MS) * seg.speed;
  });
  return Math.floor(ticks);
}

/** Simulation tick -> real time (inverse of runTickAt). */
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

export const currentSpeed = (run) => run.speed ?? run.timing.segments[run.timing.segments.length - 1].speed;

function pushSegment(run, at, speed) {
  const last = run.timing.segments.at(-1);
  if (last.speed === speed) return;
  if (last.at >= at) { last.speed = speed; return; }
  run.timing.segments.push({ at, speed });
}

export function setRunSpeed(run, speed, now) {
  run.speed = speed;
  if (!run.paused) pushSegment(run, now, speed);
  return run;
}

/** Freezes the Run at `at` (tab hidden / heartbeat lost, GDD v4.1 9). Buffs and HP stay as they are. */
export function pauseRun(run, at) {
  if (run.paused) return run;
  const when = Math.max(at, run.timing.segments.at(-1).at);
  pushSegment(run, when, 0);
  run.paused = { at: when, wave: currentWave(run, runTickAt(run, when))?.wave ?? run.cursor.wave };
  return run;
}

/** [▶ เล่นต่อ]: the Run goes on from the same tick of the same wave. */
export function resumeRun(run, now) {
  if (!run.paused) return run;
  run.paused = null;
  pushSegment(run, now, currentSpeed(run));
  return run;
}

/** The wave on screen at `tick` (the latest one that has started). */
export function currentWave(run, tick) {
  let current = run.waves[0] ?? null;
  for (const w of run.waves) if (w.startTick <= tick) current = w;
  return current;
}
