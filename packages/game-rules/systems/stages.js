import { PROTOTYPE } from '@pwd/shared/constants';
import { createRng, hashSeed, pick } from '@pwd/shared/utils';
import { AREAS, MAX_STAGE } from '../data/areas.js';

export { MAX_STAGE };

/** Where a Stage sits (GDD 6.1–6.3). Monster Level = Stage (GDD 6.6). */
export function stageInfo(stage) {
  const areaIndex = Math.min(AREAS.length - 1, Math.floor((stage - 1) / PROTOTYPE.STAGES_PER_AREA));
  const stageInArea = stage - areaIndex * PROTOTYPE.STAGES_PER_AREA;
  const area = AREAS[areaIndex];
  const boss = PROTOTYPE.BOSS_STAGES_IN_AREA[stageInArea] ?? null;
  let bossDef = null;
  let returning = false;
  if (boss === 'area') bossDef = area.areaBoss;
  if (boss === 'mid') {
    bossDef = area.midBoss ?? AREAS[areaIndex - 1].areaBoss; // a past boss reappears (GDD 6.5)
    returning = !area.midBoss;
  }
  return {
    stage, areaIndex, stageInArea, area, level: stage,
    waves: PROTOTYPE.wavesForStage(stageInArea),
    boss, bossDef, returning,
    isAreaFinal: stageInArea === PROTOTYPE.STAGES_PER_AREA,
  };
}

/** Area i is open once the final Stage (the Area Boss) of Area i-1 is cleared (GDD 6.3). */
export const areaUnlocked = (areaIndex, highestStage) => areaIndex === 0 || highestStage >= areaIndex * PROTOTYPE.STAGES_PER_AREA;
export const stageUnlocked = (stage, highestStage) => stage >= 1 && stage <= Math.min(MAX_STAGE, highestStage + 1);

function scaleMonster(def, level, kind, upgraded) {
  const k = PROTOTYPE.monsterScaling(level);
  return {
    id: def.id, name: def.name, shape: def.shape, color: def.color, dmgType: def.dmgType, kind,
    hp: Math.round(def.base.hp * k),
    atk: Math.round(def.base.atk * k),
    def: Math.round(def.base.def * k),
    mdef: Math.round(def.base.mdef * k),
    aspd: def.base.aspd,
    skill: def.skill ? { ...def.skill, mult: def.skill.mult * (upgraded ? 1.25 : 1), cdTicks: def.skill.cd * 10 } : null,
  };
}

/**
 * Monsters of every Wave of a Stage. Random from the Area pool, repeats allowed (GDD 6.4).
 * Same for every attempt of the same run, so a retry faces the same Stage (GDD 5.9).
 */
export function buildStage(stage, seed) {
  const info = stageInfo(stage);
  const rng = createRng(hashSeed(seed, stage, 7));
  const perWave = PROTOTYPE.monstersPerWave(info.areaIndex);
  const waves = [];
  for (let w = 0; w < info.waves; w += 1) {
    const last = w === info.waves - 1;
    if (last && info.bossDef) {
      // Boss in the final wave, with minions (GDD 6.5)
      waves.push([scaleMonster(info.bossDef, info.level, 'boss', info.returning), ...Array.from({ length: 2 }, () => scaleMonster(pick(rng, info.area.pool), info.level, 'normal'))]);
    } else {
      waves.push(Array.from({ length: perWave }, () => scaleMonster(pick(rng, info.area.pool), info.level, 'normal')));
    }
  }
  return waves;
}
