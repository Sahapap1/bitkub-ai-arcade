import {
  WAVES_PER_MAP, WAVES_PER_CYCLE, MINI_BOSS_EVERY, MAP_MULTIPLIER, NIGHTMARE_MULTIPLIER, WAVE_GROWTH,
  MINI_BOSS_MULT, MAP_BOSS_MULT, REWARD_PER_MAP, REWARD_PER_CYCLE,
} from '@pwd/shared/constants';
import { createRng, hashSeed, pick } from '@pwd/shared/utils';
import { MAPS } from '../data/maps.js';

/** Where a wave sits in the endless structure (GDD 4.1 / 5.6). */
export function waveInfo(wave) {
  const cycle = Math.floor((wave - 1) / WAVES_PER_CYCLE);
  const inCycle = ((wave - 1) % WAVES_PER_CYCLE) + 1;
  const mapIndex = Math.floor((inCycle - 1) / WAVES_PER_MAP);
  const waveInMap = ((wave - 1) % WAVES_PER_MAP) + 1;
  const isMapBoss = wave % WAVES_PER_MAP === 0;
  const isMiniBoss = !isMapBoss && wave % MINI_BOSS_EVERY === 0;
  return {
    wave, cycle, inCycle, mapIndex, waveInMap, isMapBoss, isMiniBoss,
    map: MAPS[mapIndex],
    mapStartWave: wave - waveInMap + 1,
    nightmare: cycle > 0,
  };
}

/** Enemy_Stat multiplier from GDD 5.6. */
export function enemyMultiplier(wave) {
  const { inCycle, mapIndex, cycle } = waveInfo(wave);
  return (1 + WAVE_GROWTH * inCycle) * MAP_MULTIPLIER ** mapIndex * NIGHTMARE_MULTIPLIER ** cycle;
}

/** Reward multiplier: +20% per map, x2 per Nightmare cycle (GDD 4.10). */
export function rewardMultiplier(wave) {
  const { mapIndex, cycle } = waveInfo(wave);
  return (1 + REWARD_PER_MAP * mapIndex) * REWARD_PER_CYCLE ** cycle;
}

const MONSTER_BASE = { hp: 95, atk: 12, def: 6, spd: 85 };
const SHAPE_MULT = {
  slime: { hp: 1.25, atk: 0.8, def: 1, spd: 0.9 },
  beast: { hp: 0.95, atk: 1.2, def: 0.8, spd: 1.15 },
  goblin: { hp: 1, atk: 1, def: 1.1, spd: 1 },
  bat: { hp: 0.7, atk: 0.95, def: 0.7, spd: 1.35 },
  golem: { hp: 1.5, atk: 1.1, def: 1.4, spd: 0.75 },
};

function makeMonster(def, kind, wave, extraMult = 1) {
  const s = SHAPE_MULT[def.shape];
  // Boss multipliers (x2.5 / x5) apply fully to HP; ATK uses a softer curve so bosses are walls, not one-shots.
  const m = enemyMultiplier(wave) * extraMult;
  const atkM = enemyMultiplier(wave) * extraMult ** 0.6;
  const nightmare = waveInfo(wave).nightmare;
  return {
    id: def.id, name: def.name, shape: def.shape, color: def.color, kind, nightmare,
    hp: Math.round(MONSTER_BASE.hp * s.hp * m),
    atk: Math.round(MONSTER_BASE.atk * s.atk * atkM * (nightmare ? 1.15 : 1)),
    def: Math.round(MONSTER_BASE.def * s.def * Math.sqrt(m)),
    spd: Math.round(MONSTER_BASE.spd * s.spd),
    crit: 5,
    critDmg: 150,
  };
}

/** Monsters of a wave. Deterministic for (runSeed, wave). */
export function buildWave(wave, runSeed) {
  const info = waveInfo(wave);
  const rng = createRng(hashSeed(runSeed, wave, 7));
  const normals = (n) => Array.from({ length: n }, () => makeMonster(pick(rng, info.map.monsters), 'normal', wave));
  if (info.isMapBoss) return [makeMonster(info.map.boss, 'boss', wave, MAP_BOSS_MULT), ...normals(2)];
  if (info.isMiniBoss) return [makeMonster(info.map.miniBoss, 'mini', wave, MINI_BOSS_MULT), ...normals(2)];
  return normals(info.waveInMap <= 20 ? 3 : info.waveInMap <= 40 ? 4 : 5);
}
