import { PROTOTYPE } from '@pwd/shared/constants';
import { createRng, hashSeed } from '@pwd/shared/utils';
import { buildStage } from '../systems/stages.js';

const interval = (aspd) => Math.max(2, Math.round(1000 / Math.max(10, aspd)));
const REGEN_EVERY = 50; // ticks (5 s)

/**
 * Real-time auto battle for one Stage (GDD 5), simulated in 100 ms ticks.
 * Pure and deterministic for (team, stage, seed, attempt): the server uses it to decide results,
 * the browser re-runs it with record=true to animate exactly the same battle.
 *
 * team: computeHero() results (with uid). Heroes start at 100% HP (GDD 5.7).
 * Returns { victory, timedOut, ticks, waves, events? }.
 */
export function simulateBattle({ team, stage, seed, attempt = 0, record = false }) {
  const rng = createRng(hashSeed(seed, stage, attempt, 13));
  const waves = buildStage(stage, seed);
  const events = record ? [] : null;
  let t = 0;

  const heroes = team.map((h, i) => ({
    key: `h${i}`, side: 'hero', hp: h.stats.hp, maxHp: h.stats.hp, s: h.stats, mods: h.mods, dmgType: h.dmgType, skill: h.skill,
    atkTimer: 1 + Math.floor(rng() * interval(h.stats.aspd)), skillTimer: Math.round(h.skill.cdTicks * 0.6),
    regenTimer: REGEN_EVERY, target: null, opener: true, guardUntil: -1, guard: 0,
  }));
  let monsters = [];
  let waveIndex = -1;
  let waveStart = 0;

  const spawn = () => {
    waveIndex += 1;
    waveStart = t;
    monsters = waves[waveIndex].map((m, i) => ({
      key: `w${waveIndex}m${i}`, side: 'monster', hp: m.hp, maxHp: m.hp, s: m, kind: m.kind, dmgType: m.dmgType,
      atkTimer: 1 + Math.floor(rng() * interval(m.aspd)), skillTimer: m.skill ? Math.round(m.skill.cdTicks * 0.7) : Infinity, target: null,
    }));
    heroes.forEach((h) => { h.target = null; h.opener = true; });
    if (events) events.push({ t, type: 'wave', wave: waveIndex });
  };

  const alive = (list) => list.filter((u) => u.hp > 0);
  const randomOf = (list) => list[Math.floor(rng() * list.length)];
  // GDD 5.3: each unit picks a random living enemy and keeps it until it falls.
  const targetOf = (u, foes) => {
    if (!u.target || u.target.hp <= 0) u.target = randomOf(foes);
    return u.target;
  };

  const damage = (src, tgt, mult, type, hits) => {
    const heroSrc = src.side === 'hero';
    const power = heroSrc ? (type === 'magic' ? src.s.matk : src.s.atk) : src.s.atk;
    const defense = type === 'magic' ? (tgt.s.mdef) : tgt.s.def;
    let bonus = 1;
    if (heroSrc) {
      const m = src.mods;
      bonus += (type === 'magic' ? m.magicDmg : m.physDmg) / 100;
      if (tgt.kind === 'boss') bonus += m.bossDmg / 100;
      if (tgt.hp / tgt.maxHp < 0.3) bonus += m.execute / 100;
      if (src.opener && m.opener) bonus += m.opener / 100;
      src.opener = false;
    } else {
      bonus *= 1 - Math.min(tgt.mods.dmgReduction, 60) / 100;
      if (tgt.guardUntil >= t) bonus *= 1 - tgt.guard;
    }
    const dmg = Math.max(1, Math.round(((power * mult * 100) / (100 + defense)) * bonus * (0.92 + rng() * 0.16)));
    tgt.hp = Math.max(0, tgt.hp - dmg);
    hits.push({ tgt: tgt.key, amount: dmg, hp: tgt.hp, type });
    if (heroSrc && src.mods.lifesteal) heal(src, src, (dmg * src.mods.lifesteal) / 100, hits, false);
    return dmg;
  };

  const heal = (src, tgt, amount, hits, applyBonus = true) => {
    if (tgt.hp <= 0) return; // no revive (GDD 5.7)
    const total = Math.round(amount * (applyBonus ? 1 + src.mods.healBonus / 100 : 1));
    const before = tgt.hp;
    tgt.hp = Math.min(tgt.maxHp, tgt.hp + total);
    if (tgt.hp > before) hits.push({ tgt: tgt.key, amount: tgt.hp - before, heal: true, hp: tgt.hp });
  };

  const emit = (type, src, hits, extra = {}) => { if (events) events.push({ t, type, src: src.key, hits, ...extra }); };

  function heroSkill(h) {
    const sk = h.skill;
    const foes = alive(monsters);
    const allies = alive(heroes);
    const hits = [];
    switch (sk.kind) {
      case 'strike': damage(h, targetOf(h, foes), sk.mult, sk.dmgType, hits); break;
      case 'multi': for (let i = 0; i < sk.n; i += 1) { const f = alive(monsters); if (f.length) damage(h, randomOf(f), sk.mult, sk.dmgType, hits); } break;
      case 'aoe': foes.forEach((f) => damage(h, f, sk.mult, sk.dmgType, hits)); break;
      case 'execute': damage(h, foes.reduce((a, b) => (a.hp <= b.hp ? a : b)), sk.mult, sk.dmgType, hits); break;
      case 'heal': heal(h, allies.reduce((a, b) => (a.hp / a.maxHp <= b.hp / b.maxHp ? a : b)), h.s.matk * sk.mult, hits); break;
      case 'healAll': allies.forEach((a) => heal(h, a, h.s.matk * sk.mult, hits)); break;
      case 'guard': h.guard = sk.reduce; h.guardUntil = t + sk.durationTicks; heal(h, h, h.maxHp * sk.heal, hits, false); break;
      default: break;
    }
    emit('skill', h, hits, { skill: sk.id, name: sk.name });
  }

  function monsterAct(m, useSkill) {
    const foes = alive(heroes);
    const hits = [];
    if (useSkill) {
      foes.forEach((h) => damage(m, h, m.s.skill.mult, m.dmgType, hits));
      emit('skill', m, hits, { skill: 'boss', name: m.s.skill.name });
    } else {
      damage(m, targetOf(m, foes), 1, m.dmgType, hits);
      emit('attack', m, hits);
    }
  }

  spawn();
  let result = null;
  const check = () => {
    if (!alive(heroes).length) { result = { victory: false }; return true; }
    if (!alive(monsters).length) {
      if (waveIndex === waves.length - 1) { result = { victory: true }; return true; }
      spawn(); // next wave appears immediately, HP and cooldowns carry over (GDD 5.8)
    }
    return false;
  };

  for (t = 1; !result; t += 1) {
    if (t - waveStart > PROTOTYPE.WAVE_TIMEOUT_TICKS) { result = { victory: false, timedOut: true }; break; }
    for (const h of heroes) {
      if (h.hp <= 0) continue;
      if (h.mods.regen && (h.regenTimer -= 1) <= 0) {
        h.regenTimer = REGEN_EVERY;
        const hits = [];
        heal(h, h, (h.maxHp * h.mods.regen) / 100, hits, false);
        if (hits.length) emit('regen', h, hits);
      }
      if ((h.skillTimer -= 1) <= 0 && alive(monsters).length) {
        h.skillTimer = h.skill.cdTicks;
        heroSkill(h);
        if (check()) break;
      }
      if ((h.atkTimer -= 1) <= 0) {
        h.atkTimer = interval(h.s.aspd);
        const hits = [];
        damage(h, targetOf(h, alive(monsters)), 1, h.dmgType, hits);
        emit('attack', h, hits);
        if (check()) break;
      }
    }
    if (result) break;
    for (const m of monsters) {
      if (m.hp <= 0) continue;
      const useSkill = (m.skillTimer -= 1) <= 0;
      if (useSkill) m.skillTimer = m.s.skill.cdTicks;
      if (useSkill || (m.atkTimer -= 1) <= 0) {
        if (!useSkill) m.atkTimer = interval(m.s.aspd);
        monsterAct(m, useSkill);
        if (check()) break;
      }
    }
  }
  if (events) events.push({ t, type: 'end', victory: result.victory });
  return { ...result, timedOut: Boolean(result.timedOut), ticks: t, waves, events };
}
