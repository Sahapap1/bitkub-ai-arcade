import { WAVE_TIMEOUT_TICKS } from '@pwd/shared/constants';
import { createRng, hashSeed, randInt } from '@pwd/shared/utils';
import { buildWave } from '../systems/waves.js';

const interval = (spd) => Math.max(3, Math.round(800 / spd));

function makeUnit(side, idx, base, extra) {
  return {
    side, idx, key: `${side === 'hero' ? 'h' : 'm'}${idx}`,
    maxHp: base.maxHp ?? base.hp, hp: base.hp, atk: base.atk, def: base.def, spd: base.spd,
    crit: base.crit, critDmg: base.critDmg, energy: 0, cd: 0, actions: 0,
    defMul: 1, buffUntil: 0, ...extra,
  };
}

/**
 * Auto-battle for one wave. Pure and deterministic for (seed, wave, team, teamState),
 * which is how the server and the browser agree on every hit (GDD 10: Battle Log + Seed).
 *
 * team:      [{ uid, class, row, stats }]       (stats fixed for the whole run)
 * teamState: [{ hp }]                            (hp carried between waves; 0 = dead)
 * returns    { cleared, timedOut, ticks, teamState, monsters, events? }
 */
export function simulateWave({ team, teamState, wave, seed, record = false }) {
  const rng = createRng(hashSeed(seed, wave, 13));
  const monsterDefs = buildWave(wave, seed);
  const heroes = team.map((h, i) => makeUnit('hero', i, { ...h.stats, maxHp: h.stats.hp, hp: teamState[i].hp }, { cls: h.class, row: h.row }));
  const monsters = monsterDefs.map((m, i) => makeUnit('monster', i, m, { kind: m.kind, nightmare: m.nightmare }));
  const units = [...heroes, ...monsters];
  units.forEach((u) => { u.cd = randInt(rng, 1, interval(u.spd)); });
  const events = record ? [] : null;
  const alive = (list) => list.filter((u) => u.hp > 0);

  let t = 0;
  const hit = (src, tgt, mult, hits, critBonus = 0) => {
    const defMul = tgt.buffUntil >= t ? tgt.defMul : 1;
    let dmg = (src.atk * mult * 100) / (100 + tgt.def * defMul);
    const crit = rng() * 100 < src.crit + critBonus;
    if (crit) dmg *= src.critDmg / 100;
    dmg = Math.max(1, Math.round(dmg * (0.9 + rng() * 0.2)));
    tgt.hp = Math.max(0, tgt.hp - dmg);
    if (tgt.side === 'hero') tgt.energy = Math.min(100, tgt.energy + 8);
    hits.push({ tgt: tgt.key, amount: dmg, crit, hp: tgt.hp });
    return dmg;
  };
  const heal = (tgt, amount, hits) => {
    const before = tgt.hp;
    tgt.hp = Math.min(tgt.maxHp, tgt.hp + Math.round(amount));
    if (tgt.hp > before) hits.push({ tgt: tgt.key, amount: tgt.hp - before, heal: true, hp: tgt.hp });
  };
  const emit = (type, src, hits, skill) => {
    if (events) events.push({ t, type, src: src.key, skill, hits });
  };

  function heroAct(u) {
    const foes = alive(monsters);
    if (!foes.length) return;
    const hits = [];
    if (u.energy >= 100) {
      u.energy = 0;
      switch (u.cls) {
        case 'warrior': foes.slice(0, 2).forEach((f) => hit(u, f, 1.6, hits)); emit('skill', u, hits, 'cleave'); return;
        case 'tank':
          heal(u, u.maxHp * 0.15, hits);
          u.defMul = 1.6; u.buffUntil = t + 40;
          emit('skill', u, hits, 'bulwark'); return;
        case 'archer': foes.forEach((f) => hit(u, f, 0.9, hits)); emit('skill', u, hits, 'volley'); return;
        case 'mage': foes.forEach((f) => hit(u, f, 1.4, hits)); emit('skill', u, hits, 'fireball'); return;
        case 'healer': {
          const allies = alive(heroes);
          const low = allies.reduce((a, b) => (a.hp / a.maxHp <= b.hp / b.maxHp ? a : b));
          heal(low, u.atk * 2.5, hits);
          allies.filter((a) => a !== low).forEach((a) => heal(a, u.atk * 0.6, hits));
          emit('skill', u, hits, 'heal'); return;
        }
        case 'assassin': {
          const weakest = foes.reduce((a, b) => (a.hp <= b.hp ? a : b));
          hit(u, weakest, 2.8, hits, 30); emit('skill', u, hits, 'backstab'); return;
        }
        default: break;
      }
    }
    u.energy = Math.min(100, u.energy + 25);
    hit(u, foes[0], u.cls === 'healer' ? 0.6 : 1, hits);
    emit('attack', u, hits);
  }

  function monsterAct(u) {
    const targets = alive(heroes);
    if (!targets.length) return;
    u.actions += 1;
    const hits = [];
    const boss = u.kind === 'boss' || u.kind === 'mini';
    if (boss && u.actions % 4 === 0) {
      targets.forEach((h) => hit(u, h, u.kind === 'boss' ? 0.9 : 0.7, hits));
      emit('skill', u, hits, 'stomp');
      return;
    }
    const front = targets.filter((h) => h.row === 'front');
    const pool = front.length ? front : targets;
    const dmg = hit(u, pool[Math.floor(rng() * pool.length)], 1, hits);
    // Nightmare "Corrupted" monsters steal life (GDD 4.2: +1 skill).
    if (u.nightmare) heal(u, dmg * 0.15, hits);
    emit('attack', u, hits);
  }

  let result = null;
  for (t = 1; t <= WAVE_TIMEOUT_TICKS; t += 1) {
    for (const u of units) {
      if (u.hp <= 0) continue;
      u.cd -= 1;
      if (u.cd > 0) continue;
      u.cd = interval(u.spd);
      if (u.side === 'hero') heroAct(u); else monsterAct(u);
      if (!alive(monsters).length) { result = { cleared: true }; break; }
      if (!alive(heroes).length) { result = { cleared: false }; break; }
    }
    if (result) break;
  }
  if (!result) result = { cleared: false, timedOut: true };

  return {
    ...result,
    ticks: Math.min(t, WAVE_TIMEOUT_TICKS),
    teamState: heroes.map((h) => ({ hp: h.hp })),
    monsters: monsterDefs,
    events,
  };
}
