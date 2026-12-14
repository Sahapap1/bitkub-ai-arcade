import { ENRAGE_AFTER_TICKS, ENRAGE_STEP, SKILL_FIRST_CAST, TICK_MS } from '@pwd/shared/constants';
import { createRng, hashSeed, randInt } from '@pwd/shared/utils';
import { CLASS_INFO } from '../data/heroes.js';
import { buildWave } from '../systems/waves.js';

const interval = (spd) => Math.max(3, Math.round(800 / spd));
const NO_MODS = { atkPct: 0, defPct: 0, spdPct: 0, crit: 0, lifesteal: 0, frontReduce: 0, cdReduce: 0 };
// Safety net only: enrage makes every wave end long before this.
const HARD_CAP_TICKS = 20000;

/** Skill cooldown in ticks for a class, after the cooldown buff (GDD 4.5 / 4.8). */
export const skillCdTicks = (cls, cdReduce = 0) => Math.max(10, Math.round(CLASS_INFO[cls].skill.cd * (1000 / TICK_MS) * (1 - cdReduce / 100)));

function makeUnit(side, idx, base, extra) {
  return {
    side, idx, key: `${side === 'hero' ? 'h' : 'm'}${idx}`,
    maxHp: base.maxHp ?? base.hp, hp: base.hp, atk: base.atk, def: base.def, spd: base.spd,
    crit: base.crit, critDmg: base.critDmg, cd: 0, actions: 0, skillCd: 0, skillTimer: 0,
    defMul: 1, buffUntil: 0, ...extra,
  };
}

/**
 * Auto-battle for one wave. Pure and deterministic for (seed, wave, team, teamState, mods, revive),
 * which is how the server and the browser agree on every hit (GDD 9: Battle Log + Seed).
 * There is no time limit (GDD 4.1): the wave ends when one side is wiped out.
 *
 * team:      [{ uid, class, row, stats }]   stats locked when the Run started (GDD 4.3)
 * teamState: [{ hp }]                        hp carried between waves; 0 = dead
 * mods:      Run Buff totals (buffMods)      our side only (GDD 4.8)
 * revive:    % HP for the first hero that falls (buff), 0 if none left
 * returns    { cleared, ticks, teamState, revive, monsters, events? }
 */
export function simulateWave({ team, teamState, wave, seed, mods = NO_MODS, revive = 0, record = false }) {
  const rng = createRng(hashSeed(seed, wave, 13));
  const monsterDefs = buildWave(wave, seed);
  const heroes = team.map((h, i) => makeUnit('hero', i, {
    ...h.stats,
    maxHp: h.stats.hp,
    hp: teamState[i].hp,
    atk: Math.round(h.stats.atk * (1 + mods.atkPct / 100)),
    def: Math.round(h.stats.def * (1 + mods.defPct / 100)),
    spd: Math.round(h.stats.spd * (1 + mods.spdPct / 100)),
    crit: h.stats.crit + mods.crit,
  }, { cls: h.class, row: h.row }));
  heroes.forEach((u) => { u.skillCd = skillCdTicks(u.cls, mods.cdReduce); u.skillTimer = Math.round(u.skillCd * SKILL_FIRST_CAST); });
  const monsters = monsterDefs.map((m, i) => makeUnit('monster', i, m, { kind: m.kind, nightmare: m.nightmare }));
  const units = [...heroes, ...monsters];
  units.forEach((u) => { u.cd = randInt(rng, 1, interval(u.spd)); });
  const events = record ? [] : null;
  const alive = (list) => list.filter((u) => u.hp > 0);
  let reviveLeft = revive;

  let t = 0;
  const enrage = () => (t > ENRAGE_AFTER_TICKS ? 1 + ENRAGE_STEP * Math.ceil((t - ENRAGE_AFTER_TICKS) / 100) : 1);
  const hit = (src, tgt, mult, hits, critBonus = 0) => {
    const defMul = tgt.buffUntil >= t ? tgt.defMul : 1;
    let dmg = (src.atk * mult * 100) / (100 + tgt.def * defMul);
    const crit = rng() * 100 < src.crit + critBonus;
    if (crit) dmg *= src.critDmg / 100;
    if (tgt.side === 'hero' && tgt.row === 'front') dmg *= 1 - mods.frontReduce / 100;
    dmg = Math.max(1, Math.round(dmg * (0.9 + rng() * 0.2) * enrage()));
    tgt.hp = Math.max(0, tgt.hp - dmg);
    const entry = { tgt: tgt.key, amount: dmg, crit, hp: tgt.hp };
    hits.push(entry);
    if (tgt.hp <= 0 && tgt.side === 'hero' && reviveLeft > 0) {
      tgt.hp = Math.round(tgt.maxHp * reviveLeft / 100);
      reviveLeft = 0;
      entry.hp = tgt.hp;
      entry.revive = true;
    }
    if (src.side === 'hero' && mods.lifesteal > 0) heal(src, dmg * mods.lifesteal / 100, hits);
    return dmg;
  };
  const heal = (tgt, amount, hits) => {
    if (tgt.hp <= 0) return;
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
    if (u.skillTimer <= 0) {
      u.skillTimer = u.skillCd;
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

  let cleared = null;
  for (t = 1; t <= HARD_CAP_TICKS; t += 1) {
    for (const u of units) {
      if (u.hp <= 0) continue;
      if (u.side === 'hero') u.skillTimer -= 1;
      u.cd -= 1;
      if (u.cd > 0) continue;
      u.cd = interval(u.spd);
      if (u.side === 'hero') heroAct(u); else monsterAct(u);
      if (!alive(monsters).length) { cleared = true; break; }
      if (!alive(heroes).length) { cleared = false; break; }
    }
    if (cleared !== null) break;
  }

  return {
    cleared: cleared === true,
    ticks: Math.min(t, HARD_CAP_TICKS),
    teamState: heroes.map((h) => ({ hp: h.hp })),
    revive: reviveLeft,
    monsters: monsterDefs,
    events,
  };
}
