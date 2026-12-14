// Hero catalog (GDD 3). Every hero has a fixed class, a fixed basic-attack damage type,
// fixed base stats + fixed growth per level, 1 active skill (cooldown, no energy) and
// passives by rarity (GDD 5.6). Numbers are prototype values for balancing.

// Class templates: base stats at Lv1 for a Common 1★ hero. aspd 100 = 1 attack per second.
export const CLASS_INFO = Object.freeze({
  warrior: { label: 'Warrior', dmgType: 'physical', base: { hp: 620, atk: 62, def: 34, matk: 10, mdef: 22, aspd: 100 } },
  tank: { label: 'Tank', dmgType: 'physical', base: { hp: 980, atk: 38, def: 58, matk: 10, mdef: 40, aspd: 80 } },
  archer: { label: 'Archer', dmgType: 'physical', base: { hp: 460, atk: 66, def: 20, matk: 10, mdef: 18, aspd: 125 } },
  mage: { label: 'Mage', dmgType: 'magic', base: { hp: 420, atk: 12, def: 18, matk: 80, mdef: 34, aspd: 85 } },
  healer: { label: 'Healer', dmgType: 'magic', base: { hp: 500, atk: 12, def: 24, matk: 58, mdef: 40, aspd: 90 } },
  assassin: { label: 'Assassin', dmgType: 'physical', base: { hp: 480, atk: 72, def: 22, matk: 10, mdef: 18, aspd: 140 } },
});

const RARITY_BASE = { common: 1, uncommon: 1.3, epic: 1.75, legendary: 2.4 };
const GROWTH_RATE = 0.075; // each level adds 7.5% of base (aspd does not grow)

// ---------- Active skills ----------
// kind: strike (current target) | multi (n random) | aoe (all) | execute (lowest HP)
//       heal (lowest-HP ally) | healAll | guard (self: damage reduction + heal)
// cd in seconds, mult × ATK (physical) or × MATK (magic / heals)
const A = {
  powerSlash: { name: 'Power Slash', kind: 'strike', cd: 6, mult: 2.4, text: 'ฟันเป้าหมาย 240%' },
  cleave: { name: 'Cleave', kind: 'multi', n: 2, cd: 7, mult: 1.6, text: 'ฟันศัตรูสุ่ม 2 ตัว 160%' },
  dragonDive: { name: 'Dragon Dive', kind: 'aoe', cd: 9, mult: 1.8, text: 'พุ่งใส่ศัตรูทุกตัว 180%' },
  shieldWall: { name: 'Shield Wall', kind: 'guard', cd: 10, reduce: 0.4, duration: 4, heal: 0.12, text: 'ลดดาเมจที่รับ 40% 4 วินาที และฟื้น HP 12%' },
  taunt: { name: 'Iron Will', kind: 'guard', cd: 12, reduce: 0.5, duration: 5, heal: 0.18, text: 'ลดดาเมจที่รับ 50% 5 วินาที และฟื้น HP 18%' },
  aimedShot: { name: 'Aimed Shot', kind: 'strike', cd: 5, mult: 2.2, text: 'ยิงเป้าหมาย 220%' },
  volley: { name: 'Volley', kind: 'aoe', cd: 8, mult: 1.0, text: 'ยิงศัตรูทุกตัว 100%' },
  frostArrow: { name: 'Frost Arrow', kind: 'multi', n: 3, cd: 7, mult: 1.3, text: 'ยิงศัตรูสุ่ม 3 ตัว 130%' },
  fireball: { name: 'Fireball', kind: 'aoe', cd: 8, mult: 1.4, dmgType: 'magic', text: 'ระเบิดศัตรูทุกตัว 140% (เวท)' },
  arcaneBolt: { name: 'Arcane Bolt', kind: 'strike', cd: 5, mult: 2.6, dmgType: 'magic', text: 'ยิงเวทใส่เป้าหมาย 260%' },
  voidCollapse: { name: 'Void Collapse', kind: 'aoe', cd: 10, mult: 2.4, dmgType: 'magic', text: 'ถล่มศัตรูทุกตัว 240% (เวท)' },
  mend: { name: 'Mend', kind: 'heal', cd: 6, mult: 2.2, text: 'ฟื้น HP เพื่อนที่เลือดน้อยสุด 220% MATK' },
  prayer: { name: 'Prayer', kind: 'healAll', cd: 9, mult: 1.0, text: 'ฟื้น HP เพื่อนทุกคน 100% MATK' },
  sanctuary: { name: 'Sanctuary', kind: 'healAll', cd: 9, mult: 1.6, text: 'ฟื้น HP เพื่อนทุกคน 160% MATK' },
  backstab: { name: 'Backstab', kind: 'execute', cd: 6, mult: 2.8, text: 'แทงศัตรูที่ HP น้อยสุด 280%' },
  shadowFlurry: { name: 'Shadow Flurry', kind: 'multi', n: 4, cd: 8, mult: 1.2, text: 'ฟันศัตรูสุ่ม 4 ครั้ง 120%' },
  reap: { name: 'Reap', kind: 'execute', cd: 6, mult: 4.0, text: 'เก็บศัตรูที่ HP น้อยสุด 400%' },
};

// ---------- Passives ----------
// kind: stat {stat, pct} | lifesteal | regen (%maxHP / 5 s) | bossDmg | execute (<30% HP)
//       dmgReduction | cdr (active cooldown) | healBonus
const P = {
  toughness: { name: 'Toughness', kind: 'stat', stat: 'hp', value: 10, text: 'HP +{v}%' },
  sharpEdge: { name: 'Sharp Edge', kind: 'stat', stat: 'atk', value: 10, text: 'ATK +{v}%' },
  arcaneMind: { name: 'Arcane Mind', kind: 'stat', stat: 'matk', value: 10, text: 'MATK +{v}%' },
  ironSkin: { name: 'Iron Skin', kind: 'stat', stat: 'def', value: 12, text: 'DEF +{v}%' },
  spellWard: { name: 'Spell Ward', kind: 'stat', stat: 'mdef', value: 12, text: 'MDEF +{v}%' },
  quickHands: { name: 'Quick Hands', kind: 'stat', stat: 'aspd', value: 8, text: 'Attack Speed +{v}%' },
  bloodthirst: { name: 'Bloodthirst', kind: 'lifesteal', value: 6, text: 'ดูดเลือด {v}% ของดาเมจ' },
  secondWind: { name: 'Second Wind', kind: 'regen', value: 3, text: 'ฟื้น HP {v}% ทุก 5 วินาที' },
  giantSlayer: { name: 'Giant Slayer', kind: 'bossDmg', value: 15, text: 'ดาเมจต่อบอส +{v}%' },
  finisher: { name: 'Finisher', kind: 'execute', value: 20, text: 'ดาเมจต่อศัตรู HP < 30% +{v}%' },
  bulwark: { name: 'Bulwark', kind: 'dmgReduction', value: 6, text: 'ลดดาเมจที่รับ {v}%' },
  focus: { name: 'Focus', kind: 'cdr', value: 10, text: 'คูลดาวน์สกิล -{v}%' },
  blessing: { name: 'Blessing', kind: 'healBonus', value: 15, text: 'การฮีล +{v}%' },
};

const hero = (id, name, rarity, cls, palette, active, passives, tweak = {}) => ({
  id, name, rarity, class: cls, palette, active: { id: active, ...A[active] }, passives: passives.map((p) => ({ id: p, ...P[p] })), tweak,
});

export const HERO_CATALOG = Object.freeze([
  // Common — 1 passive
  hero('rookie_knight', 'Rookie Knight', 'common', 'warrior', { body: 0x9ca3af, accent: 0x2563eb, hair: 0x854d0e }, 'powerSlash', ['toughness']),
  hero('village_archer', 'Village Archer', 'common', 'archer', { body: 0x65a30d, accent: 0x92400e, hair: 0xca8a04 }, 'aimedShot', ['quickHands']),
  hero('apprentice_cleric', 'Apprentice Cleric', 'common', 'healer', { body: 0xf5f5f4, accent: 0xfacc15, hair: 0xfde68a }, 'mend', ['blessing']),
  hero('hedge_mage', 'Hedge Mage', 'common', 'mage', { body: 0x1d4ed8, accent: 0x93c5fd, hair: 0xe5e7eb }, 'arcaneBolt', ['arcaneMind']),
  hero('militia_guard', 'Militia Guard', 'common', 'tank', { body: 0x78716c, accent: 0xb45309, hair: 0x44403c }, 'shieldWall', ['ironSkin']),
  // Uncommon — 1–2 passives
  hero('rogue_scout', 'Rogue Scout', 'uncommon', 'assassin', { body: 0x374151, accent: 0x10b981, hair: 0x111827 }, 'backstab', ['finisher']),
  hero('iron_squire', 'Iron Squire', 'uncommon', 'tank', { body: 0x6b7280, accent: 0xdc2626, hair: 0x78350f }, 'shieldWall', ['ironSkin', 'spellWard']),
  hero('ember_adept', 'Ember Adept', 'uncommon', 'mage', { body: 0xb91c1c, accent: 0xfb923c, hair: 0x1f2937 }, 'fireball', ['arcaneMind']),
  hero('forest_ranger', 'Forest Ranger', 'uncommon', 'archer', { body: 0x166534, accent: 0xa3e635, hair: 0x713f12 }, 'frostArrow', ['quickHands', 'sharpEdge']),
  hero('moon_acolyte', 'Moon Acolyte', 'uncommon', 'healer', { body: 0xc4b5fd, accent: 0xf0abfc, hair: 0xe0e7ff }, 'prayer', ['blessing']),
  // Epic — 2 passives
  hero('ember_knight', 'Ember Knight', 'epic', 'warrior', { body: 0xdc2626, accent: 0xfbbf24, hair: 0x7f1d1d }, 'cleave', ['sharpEdge', 'bloodthirst']),
  hero('frost_ranger', 'Frost Ranger', 'epic', 'archer', { body: 0x0ea5e9, accent: 0xe0f2fe, hair: 0xf8fafc }, 'volley', ['quickHands', 'giantSlayer']),
  hero('stone_warden', 'Stone Warden', 'epic', 'tank', { body: 0x57534e, accent: 0x84cc16, hair: 0x292524 }, 'taunt', ['bulwark', 'secondWind']),
  hero('storm_weaver', 'Storm Weaver', 'epic', 'mage', { body: 0x0d9488, accent: 0x67e8f9, hair: 0xf1f5f9 }, 'fireball', ['arcaneMind', 'focus']),
  hero('shadow_fang', 'Shadow Fang', 'epic', 'assassin', { body: 0x1e1b4b, accent: 0xa855f7, hair: 0x0f172a }, 'shadowFlurry', ['finisher', 'quickHands']),
  hero('moon_priestess', 'Moon Priestess', 'epic', 'healer', { body: 0xa78bfa, accent: 0xfde047, hair: 0xede9fe }, 'sanctuary', ['blessing', 'spellWard']),
  // Legendary — 3 passives
  hero('dragon_lancer', 'Dragon Lancer', 'legendary', 'warrior', { body: 0x991b1b, accent: 0xf59e0b, hair: 0xfef3c7 }, 'dragonDive', ['sharpEdge', 'bloodthirst', 'giantSlayer']),
  hero('abyss_knight', 'Abyss Knight', 'legendary', 'tank', { body: 0x312e81, accent: 0xec4899, hair: 0x020617 }, 'taunt', ['bulwark', 'toughness', 'secondWind']),
  hero('void_empress', 'Void Empress', 'legendary', 'mage', { body: 0x4c1d95, accent: 0xf472b6, hair: 0xfafafa }, 'voidCollapse', ['arcaneMind', 'focus', 'giantSlayer']),
  hero('celestial_oracle', 'Celestial Oracle', 'legendary', 'healer', { body: 0xfef9c3, accent: 0x38bdf8, hair: 0xfde047 }, 'sanctuary', ['blessing', 'focus', 'secondWind']),
  hero('eclipse_reaper', 'Eclipse Reaper', 'legendary', 'assassin', { body: 0x0f172a, accent: 0xef4444, hair: 0x9ca3af }, 'reap', ['finisher', 'bloodthirst', 'quickHands']),
]);

const BY_ID = new Map(HERO_CATALOG.map((h) => [h.id, h]));
export function getHeroDef(id) {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`Unknown hero: ${id}`);
  return def;
}

/** Fixed base stats at Lv1, 1★ for a hero (GDD 3.5: growth is fixed, never rolled). */
export function heroBase(def) {
  const { base } = CLASS_INFO[def.class];
  const m = RARITY_BASE[def.rarity];
  return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, k === 'aspd' ? v : Math.round(v * m * (def.tweak[k] ?? 1))]));
}

/** Fixed growth per level (aspd does not grow with level). */
export function heroGrowth(def) {
  const b = heroBase(def);
  return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, k === 'aspd' ? 0 : Math.round(v * GROWTH_RATE * 10) / 10]));
}

export const basicDamageType = (def) => CLASS_INFO[def.class].dmgType;
export const skillDamageType = (def) => def.active.dmgType ?? CLASS_INFO[def.class].dmgType;

export const STARTER_HEROES = Object.freeze(['rookie_knight', 'village_archer', 'apprentice_cleric']);
