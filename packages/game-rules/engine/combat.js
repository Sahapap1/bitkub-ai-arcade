import { ENRAGE_AFTER_TICKS, ENRAGE_STEP, SKILL_FIRST_CAST, TICK_MS, RESURRECTION, RESURRECT_CAST_TICKS } from '@pwd/shared/constants';
import { createRng, hashSeed, randInt } from '@pwd/shared/utils';
import { CLASS_INFO, getHeroDef } from '../data/heroes.js';
import { buildWave } from '../systems/waves.js';

const interval = (spd) => Math.max(3, Math.round(800 / spd));
const NO_MODS = { atkPct: 0, defPct: 0, spdPct: 0, crit: 0, lifesteal: 0, frontReduce: 0, cdReduce: 0 };
// Safety net only: enrage makes every wave end long before this.
const HARD_CAP_TICKS = 20000;

// ---------- Positions (GDD 4.2, v4.0) ----------
// One horizontal line in the battle scene's base pixels (640 wide, Art Design v1 3). Melee units walk at each
// other and clash in the middle; ranged units shoot from where they stand and follow when the front moves out of range.
// Nobody walks backwards: heroes only move right, monsters only left.
export const WALK_PX = 3; // per tick
export const RANGE = { melee: 20, archer: 207, mage: 162, healer: 150, monster: 140 }; // v4.0: archer/mage −10%
const SIZE_PAD = { boss: 18, mini: 10, normal: 0 };
const RANGED_CLASSES = new Set(['archer', 'mage', 'healer']);
const RANGED_SHAPES = new Set(['bat']);

/** Start x of every hero (x 25–45% of the 640 scene): front row nearest the enemy, back row behind it. */
export function heroHomeX(team) {
  let f = 0;
  let b = 0;
  return team.map((h) => (h.row === 'front' ? 280 - 18 * f++ : 190 - 18 * b++));
}

/** Start x of every monster (x 60–85%): bosses at the back of their pack, the rest in a loose line. */
export function monsterHomeX(monsters) {
  let n = 0;
  return monsters.map((m) => (m.kind === 'normal' ? 400 + 24 * n++ : 530));
}

/** Resurrection charges a hero starts a Run with (GDD v4.1 4.3: Legendary+ Healers only). */
export function resurrectionCharges(member) {
  if (member.class !== 'healer') return 0;
  return RESURRECTION[getHeroDef(member.heroId).rarity]?.charges ?? 0;
}

export const isRangedMonster = (m) => RANGED_SHAPES.has(m.shape) && m.kind === 'normal';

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
 * teamState: [{ hp, res?, died? }]          hp carried between waves; 0 = dead · res = Resurrection charges left
 *                                            · died = order of death (latest = highest), for the Resurrection target
 * mods:      Run Buff totals (buffMods)      our side only (GDD 4.8)
 * revive:    % HP for the first hero that falls (buff), 0 if none left
 * returns    { cleared, ticks, teamState, revive, monsters, events?, tracks? }
 *            tracks: per unit [[tick, x], ...] — x moves linearly between points (for the scene)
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
  }, { cls: h.class, row: h.row, res: teamState[i].res ?? 0, died: teamState[i].died ?? 0, rarity: h.heroId ? getHeroDef(h.heroId).rarity : 'common' }));
  let deathSeq = Math.max(0, ...heroes.map((u) => u.died));
  heroes.forEach((u) => { u.skillCd = skillCdTicks(u.cls, mods.cdReduce); u.skillTimer = Math.round(u.skillCd * SKILL_FIRST_CAST); });
  const monsters = monsterDefs.map((m, i) => makeUnit('monster', i, m, { kind: m.kind, nightmare: m.nightmare, ranged: isRangedMonster(m) }));
  heroHomeX(team).forEach((x, i) => { heroes[i].x = x; heroes[i].ranged = RANGED_CLASSES.has(heroes[i].cls); });
  monsterHomeX(monsterDefs).forEach((x, i) => { monsters[i].x = x; });
  const units = [...heroes, ...monsters];
  units.forEach((u) => { u.vx = 0; u.track = [[0, u.x]]; });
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
    if (tgt.hp <= 0 && tgt.side === 'hero') { deathSeq += 1; tgt.died = deathSeq; }
    if (src.side === 'hero' && mods.lifesteal > 0) heal(src, dmg * mods.lifesteal / 100, hits);
    return dmg;
  };
  const heal = (tgt, amount, hits) => {
    if (tgt.hp <= 0) return;
    const before = tgt.hp;
    tgt.hp = Math.min(tgt.maxHp, tgt.hp + Math.round(amount));
    if (tgt.hp > before) hits.push({ tgt: tgt.key, amount: tgt.hp - before, heal: true, hp: tgt.hp });
  };
  // ---- movement ----
  const reach = (u, tgt) => (u.ranged ? RANGE[u.side === 'hero' ? u.cls : 'monster'] : RANGE.melee + SIZE_PAD[tgt.kind ?? 'normal']);
  const dist = (a, b) => Math.abs(a.x - b.x);
  const nearest = (u, list) => list.reduce((a, b) => (dist(u, b) < dist(u, a) ? b : a));
  const inRange = (u, tgt) => dist(u, tgt) <= reach(u, tgt) + 0.001;
  function move(u) {
    const foes = alive(u.side === 'hero' ? monsters : heroes);
    let x = u.x;
    if (foes.length) {
      const tgt = nearest(u, foes);
      if (!inRange(u, tgt)) {
        const dir = u.side === 'hero' ? 1 : -1;
        const stop = tgt.x - dir * reach(u, tgt);
        x = dir > 0 ? Math.min(u.x + WALK_PX, stop) : Math.max(u.x - WALK_PX, stop);
        if (u.ranged) {
          // Ranged units never walk past their own melee line.
          const melee = alive(u.side === 'hero' ? heroes : monsters).filter((o) => !o.ranged);
          if (melee.length) {
            const line = dir > 0 ? Math.min(...melee.map((o) => o.x)) - 12 : Math.max(...melee.map((o) => o.x)) + 12;
            x = dir > 0 ? Math.max(u.x, Math.min(x, line)) : Math.min(u.x, Math.max(x, line));
          }
        }
      }
    }
    const vx = x - u.x;
    if (vx !== u.vx && events) u.track.push([t - 1, u.x]);
    u.vx = vx;
    u.x = x;
  }
  const targetsInRange = (u, list) => list.filter((f) => inRange(u, f));

  const emit = (type, src, hits, skill) => {
    if (events) events.push({ t, type, src: src.key, skill, hits });
  };

  // Resurrection (GDD v4.1 4.3): a Legendary+ Healer with a charge left raises the latest fallen ally as soon as
  // one is down and the skill is ready. 1.5 s cast that hits cannot break; it fails only if the Healer falls.
  function tryResurrect(u) {
    if (u.cls !== 'healer' || u.res <= 0 || u.skillTimer > 0 || u.casting) return false;
    const dead = heroes.filter((h) => h.hp <= 0 && h !== u);
    if (!dead.length) return false;
    const target = dead.reduce((a, b) => (b.died > a.died ? b : a));
    u.casting = { target, until: t + RESURRECT_CAST_TICKS };
    u.skillTimer = u.skillCd;
    emit('cast', u, [{ tgt: target.key, amount: 0 }], 'resurrect');
    return true;
  }
  function finishCast(u) {
    const { target } = u.casting;
    u.casting = null;
    u.res -= 1;
    if (target.hp > 0) return;
    target.hp = Math.round(target.maxHp * RESURRECTION[u.rarity].hp);
    target.cd = interval(target.spd);
    emit('skill', u, [{ tgt: target.key, amount: target.hp, heal: true, revive: true, hp: target.hp }], 'resurrect');
  }

  function heroAct(u) {
    if (tryResurrect(u)) return true;
    const foes = alive(monsters).sort((a, b) => dist(u, a) - dist(u, b));
    if (!foes.length || !inRange(u, foes[0])) return false;
    const hits = [];
    if (u.skillTimer <= 0) {
      u.skillTimer = u.skillCd;
      switch (u.cls) {
        case 'warrior': foes.slice(0, 2).forEach((f) => hit(u, f, 1.6, hits)); emit('skill', u, hits, 'cleave'); return true;
        case 'tank':
          heal(u, u.maxHp * 0.15, hits);
          u.defMul = 1.6; u.buffUntil = t + 40;
          emit('skill', u, hits, 'bulwark'); return true;
        case 'archer': foes.forEach((f) => hit(u, f, 0.9, hits)); emit('skill', u, hits, 'volley'); return true;
        case 'mage': foes.forEach((f) => hit(u, f, 1.4, hits)); emit('skill', u, hits, 'fireball'); return true;
        case 'healer': {
          const allies = alive(heroes);
          const low = allies.reduce((a, b) => (a.hp / a.maxHp <= b.hp / b.maxHp ? a : b));
          heal(low, u.atk * 2.5, hits);
          allies.filter((a) => a !== low).forEach((a) => heal(a, u.atk * 0.6, hits));
          emit('skill', u, hits, 'heal'); return true;
        }
        case 'assassin': {
          const weakest = foes.reduce((a, b) => (a.hp <= b.hp ? a : b));
          hit(u, weakest, 2.8, hits, 30); emit('skill', u, hits, 'backstab'); return true;
        }
        default: break;
      }
    }
    hit(u, foes[0], u.cls === 'healer' ? 0.6 : 1, hits);
    emit('attack', u, hits);
    return true;
  }

  function monsterAct(u) {
    const targets = alive(heroes);
    if (!targets.length) return false;
    const reachable = targetsInRange(u, targets);
    if (!reachable.length) return false;
    u.actions += 1;
    const hits = [];
    const boss = u.kind === 'boss' || u.kind === 'mini';
    if (boss && u.actions % 4 === 0) {
      targets.forEach((h) => hit(u, h, u.kind === 'boss' ? 0.9 : 0.7, hits));
      emit('skill', u, hits, 'stomp');
      return true;
    }
    // Melee hits whoever stands in front of it; ranged monsters pick among the heroes in range, front row first.
    const front = reachable.filter((h) => h.row === 'front');
    const pool = front.length ? front : reachable;
    const target = u.ranged ? pool[Math.floor(rng() * pool.length)] : nearest(u, reachable);
    const dmg = hit(u, target, 1, hits);
    // Nightmare "Corrupted" monsters steal life (GDD 4.2: +1 skill).
    if (u.nightmare) heal(u, dmg * 0.15, hits);
    emit('attack', u, hits);
    return true;
  }

  let cleared = null;
  for (t = 1; t <= HARD_CAP_TICKS; t += 1) {
    for (const u of units) if (u.hp > 0 && !u.casting) move(u);
    for (const u of units) {
      if (u.hp <= 0) { if (u.casting) u.casting = null; continue; }
      if (u.side === 'hero') u.skillTimer -= 1;
      if (u.casting) { if (t >= u.casting.until) finishCast(u); continue; }
      u.cd = Math.max(0, u.cd - 1);
      if (u.cd > 0) continue;
      // Ready but nobody in reach: keep walking and strike on arrival.
      const acted = u.side === 'hero' ? heroAct(u) : monsterAct(u);
      if (acted) u.cd = interval(u.spd);
      if (!alive(monsters).length) { cleared = true; break; }
      if (!alive(heroes).length) { cleared = false; break; }
    }
    if (cleared !== null) break;
  }

  const end = Math.min(t, HARD_CAP_TICKS);
  if (events) units.forEach((u) => u.track.push([end, u.x]));
  return {
    cleared: cleared === true,
    ticks: end,
    teamState: heroes.map((h) => ({ hp: h.hp, res: h.res, died: h.hp > 0 ? 0 : h.died })),
    revive: reviveLeft,
    monsters: monsterDefs,
    events,
    tracks: events ? Object.fromEntries(units.map((u) => [u.key, u.track])) : null,
  };
}
