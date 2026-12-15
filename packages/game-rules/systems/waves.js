import {
  STAGE_BASE, STAGE_GROWTH, NIGHTMARE_MULTIPLIER, MINI_BOSS_STAGE, BOSS_STAGE, MINI_BOSS_MULT, MAP_BOSS_MULT,
} from '@pwd/shared/constants';
import { createRng, hashSeed, pick } from '@pwd/shared/utils';
import { MAPS } from '../data/maps.js';

/**
 * Where a stage sits (GDD v5.0 3.2). `ctx` = { mapIndex, nightmare } of the Run.
 * Stage 8 = Mini-Boss, Stage 10 = Map Boss, on every map.
 */
export function stageInfo(ctx, stage) {
  const mapIndex = ctx.mapIndex ?? 0;
  return {
    stage,
    mapIndex,
    map: MAPS[mapIndex],
    nightmare: Boolean(ctx.nightmare),
    isMiniBoss: stage === MINI_BOSS_STAGE,
    isMapBoss: stage === BOSS_STAGE,
  };
}

/** Enemy stat multiplier: the same on all 5 maps in Normal (GDD v5.0 3.2), a big jump in Nightmare ⚙️. */
export function enemyMultiplier(ctx, stage) {
  return (STAGE_BASE + STAGE_GROWTH * (stage - 1)) * (ctx.nightmare ? NIGHTMARE_MULTIPLIER : 1);
}

const MONSTER_BASE = { hp: 95, atk: 12, def: 6, spd: 85 };
const SHAPE_MULT = {
  slime: { hp: 1.25, atk: 0.8, def: 1, spd: 0.9 },
  beast: { hp: 0.95, atk: 1.2, def: 0.8, spd: 1.15 },
  goblin: { hp: 1, atk: 1, def: 1.1, spd: 1 },
  bat: { hp: 0.7, atk: 0.95, def: 0.7, spd: 1.35 },
  golem: { hp: 1.5, atk: 1.1, def: 1.4, spd: 0.75 },
};

function makeMonster(def, kind, ctx, stage, extraMult = 1) {
  const s = SHAPE_MULT[def.shape];
  // Boss multipliers (x2.5 / x5) apply fully to HP; ATK uses a softer curve so bosses are walls, not one-shots.
  const m = enemyMultiplier(ctx, stage) * extraMult;
  const atkM = enemyMultiplier(ctx, stage) * extraMult ** 0.6;
  const nightmare = Boolean(ctx.nightmare);
  return {
    id: def.id, name: def.name, shape: def.shape, color: def.color, kind, nightmare,
    hp: Math.round(MONSTER_BASE.hp * s.hp * m),
    atk: Math.round(MONSTER_BASE.atk * s.atk * atkM * (nightmare ? 1.15 : 1)),
    def: Math.round(MONSTER_BASE.def * s.def * Math.sqrt(m)),
    spd: Math.round(MONSTER_BASE.spd * s.spd),
    crit: 5,
    critDmg: 150,
    critRes: 0,
    eva: def.shape === 'bat' ? 5 : 0,
  };
}

/** Monsters of a stage. Deterministic for (run seed, stage). */
export function buildStage(ctx, stage, runSeed) {
  const info = stageInfo(ctx, stage);
  const rng = createRng(hashSeed(runSeed, stage, 7));
  const normals = (n) => Array.from({ length: n }, () => makeMonster(pick(rng, info.map.monsters), 'normal', ctx, stage));
  if (info.isMapBoss) return [makeMonster(info.map.boss, 'boss', ctx, stage, MAP_BOSS_MULT), ...normals(2)];
  if (info.isMiniBoss) return [makeMonster(info.map.miniBoss, 'mini', ctx, stage, MINI_BOSS_MULT), ...normals(2)];
  return normals(stage <= 3 ? 3 : stage <= 7 ? 4 : 5);
}
