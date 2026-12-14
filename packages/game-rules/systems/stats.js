import { PROTOTYPE, STATS } from '@pwd/shared/constants';
import { getHeroDef, heroBase, heroGrowth, basicDamageType, skillDamageType } from '../data/heroes.js';
import { AFFIXES, getSet, itemMainStats } from '../data/equipment.js';

const MOD_KEYS = ['lifesteal', 'regen', 'bossDmg', 'execute', 'dmgReduction', 'cdr', 'healBonus', 'physDmg', 'magicDmg', 'goldGain', 'expGain', 'dropRate', 'opener'];
const emptyMods = () => Object.fromEntries(MOD_KEYS.map((k) => [k, 0]));

/** The one Legendary Set a hero has complete (all 6 pieces), or null (GDD 8.8: no partial bonus). */
export function activeSet(items) {
  const counts = {};
  items.forEach((i) => { if (i.set) counts[i.set] = (counts[i.set] ?? 0) + 1; });
  const full = Object.entries(counts).find(([, n]) => n >= 6);
  return full ? getSet(full[0]) : null;
}

/**
 * Final combat numbers for a hero.
 * input: { heroId, level, star, items: [item objects currently equipped] }
 * Order: (base + growth × (level-1)) × star bonus + item main stats, then all % bonuses added together.
 * All affixes are active and same-type effects stack additively (GDD 8.6).
 */
export function computeHero({ heroId, level, star, items = [] }) {
  const def = getHeroDef(heroId);
  const base = heroBase(def);
  const growth = heroGrowth(def);
  const starMult = 1 + PROTOTYPE.STAR_STAT_BONUS * (star - 1);
  const passiveScale = 1 + PROTOTYPE.STAR_PASSIVE_BONUS * (star - 1);
  const skillScale = 1 + PROTOTYPE.STAR_SKILL_BONUS * (star - 1);

  const flat = Object.fromEntries(STATS.map((s) => [s, 0]));
  const pct = Object.fromEntries(STATS.map((s) => [s, 0]));
  const mods = emptyMods();

  for (const p of def.passives) {
    const v = p.value * passiveScale;
    if (p.kind === 'stat') pct[p.stat] += v;
    else mods[p.kind] += v;
  }
  for (const item of items) {
    for (const [k, v] of Object.entries(itemMainStats(item))) flat[k] += v;
    for (const a of item.affixes) {
      const info = AFFIXES[a.id];
      if (info.stat) pct[info.stat] += a.value;
      else mods[a.id] += a.value;
    }
  }
  const set = activeSet(items);
  if (set) {
    for (const [k, v] of Object.entries(set.bonus.stats)) pct[k] += v;
    const e = set.bonus.effect;
    if (e.kind === 'aspd') pct.aspd += e.value;
    else mods[e.kind] += e.value;
  }

  const stats = {};
  for (const s of STATS) {
    const leveled = s === 'aspd' ? base.aspd : (base[s] + growth[s] * (level - 1)) * starMult;
    stats[s] = Math.round((leveled + flat[s]) * (1 + pct[s] / 100));
  }
  const a = def.active;
  return {
    heroId,
    class: def.class,
    rarity: def.rarity,
    dmgType: basicDamageType(def),
    stats,
    mods,
    set: set?.id ?? null,
    skill: {
      id: a.id, name: a.name, kind: a.kind, n: a.n ?? 1,
      dmgType: skillDamageType(def),
      cdTicks: Math.max(10, Math.round((a.cd * 10) * (1 - Math.min(mods.cdr, 60) / 100))),
      mult: (a.mult ?? 0) * skillScale,
      reduce: a.reduce ? Math.min(0.8, a.reduce * skillScale) : 0,
      durationTicks: (a.duration ?? 0) * 10,
      heal: (a.heal ?? 0) * skillScale,
    },
  };
}

/** One number for sorting and display. */
export const powerScore = (s) => Math.round(s.hp / 8 + s.atk * 2 + s.matk * 2 + s.def * 1.5 + s.mdef * 1.5 + s.aspd * 1.5);

/** Farming bonuses of the whole deployed team (utility affixes stack additively, GDD 8.6). */
export function teamFarmBonus(units) {
  return units.reduce((acc, u) => ({
    goldGain: acc.goldGain + u.mods.goldGain, expGain: acc.expGain + u.mods.expGain, dropRate: acc.dropRate + u.mods.dropRate,
  }), { goldGain: 0, expGain: 0, dropRate: 0 });
}
