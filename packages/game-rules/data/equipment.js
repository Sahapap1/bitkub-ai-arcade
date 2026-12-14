import { PROTOTYPE, RARITIES } from '@pwd/shared/constants';

// Equipment (GDD 8). Main stats follow a traditional-RPG mapping. Weapon and Armor are decided
// (GDD 8.3); the Helmet/Gloves/Boots/Accessory mapping is open, so MAIN_STAT below marks them provisional.

export const WEAPON_TYPES = Object.freeze({
  sword: { name: 'Sword', stat: 'atk', icon: '🗡' },
  axe: { name: 'Axe', stat: 'atk', icon: '🪓' },
  bow: { name: 'Bow', stat: 'atk', icon: '🏹' },
  dagger: { name: 'Dagger', stat: 'atk', icon: '🔪' },
  hammer: { name: 'Hammer', stat: 'atk', icon: '🔨' },
  staff: { name: 'Staff', stat: 'matk', icon: '🪄' },
  tome: { name: 'Tome', stat: 'matk', icon: '📖' },
  scepter: { name: 'Scepter', stat: 'matk', icon: '⚚' },
});

// Main stat value at Common, Area 1. provisional: true = GDD 8.3 leaves the mapping open.
export const MAIN_STAT = Object.freeze({
  weapon: { stats: null, base: 22 }, // stat from weapon type (GDD)
  armor: { stats: ['hp'], base: 160 }, // GDD
  helmet: { stats: ['def'], base: 12, provisional: true },
  gloves: { stats: ['aspd'], base: 6, provisional: true },
  boots: { stats: ['mdef'], base: 12, provisional: true },
  accessory: { stats: ['atk', 'matk'], base: 9, provisional: true },
});

export const SLOT_ICON = Object.freeze({ armor: '🥋', helmet: '⛑', gloves: '🧤', boots: '👢', accessory: '💍' });

// Affixes (GDD 8.4 / 8.5). slots: null = Universal, otherwise Slot-specific. Weight: lower = rarer.
// Values are percentages; min–max and weights are prototype numbers (GDD 8.6: deferred to balancing).
export const AFFIXES = Object.freeze({
  hpPct: { name: 'HP', category: 'basic', stat: 'hp', slots: null, weight: 100, min: 3, max: 10 },
  atkPct: { name: 'ATK', category: 'basic', stat: 'atk', slots: null, weight: 90, min: 3, max: 10 },
  matkPct: { name: 'MATK', category: 'basic', stat: 'matk', slots: null, weight: 90, min: 3, max: 10 },
  defPct: { name: 'DEF', category: 'basic', stat: 'def', slots: null, weight: 90, min: 3, max: 10 },
  mdefPct: { name: 'MDEF', category: 'basic', stat: 'mdef', slots: null, weight: 90, min: 3, max: 10 },
  aspdPct: { name: 'Attack Speed', category: 'basic', stat: 'aspd', slots: ['weapon', 'gloves', 'accessory'], weight: 60, min: 2, max: 8 },
  bossDmg: { name: 'Boss Damage', category: 'combat', slots: ['weapon', 'gloves', 'accessory'], weight: 40, min: 5, max: 15 },
  execute: { name: 'Damage vs Low HP', category: 'combat', slots: ['weapon', 'gloves'], weight: 30, min: 8, max: 25 },
  healBonus: { name: 'Healing', category: 'combat', slots: ['weapon', 'armor', 'accessory'], weight: 40, min: 5, max: 20 },
  lifesteal: { name: 'Lifesteal', category: 'combat', slots: ['weapon', 'accessory'], weight: 20, min: 2, max: 6 },
  dmgReduction: { name: 'Damage Reduction', category: 'combat', slots: ['armor', 'helmet', 'boots'], weight: 30, min: 2, max: 8 },
  physDmg: { name: 'Physical Damage', category: 'combat', slots: ['weapon', 'gloves'], weight: 40, min: 4, max: 12 },
  magicDmg: { name: 'Magic Damage', category: 'combat', slots: ['weapon', 'accessory'], weight: 40, min: 4, max: 12 },
  goldGain: { name: 'Gold Gain', category: 'utility', slots: ['helmet', 'boots', 'accessory'], weight: 35, min: 5, max: 20 },
  expGain: { name: 'EXP Gain', category: 'utility', slots: ['helmet', 'boots', 'accessory'], weight: 35, min: 5, max: 20 },
  dropRate: { name: 'Drop Rate', category: 'utility', slots: ['boots', 'accessory'], weight: 20, min: 3, max: 12 },
});

export const affixPool = (slot) => Object.entries(AFFIXES).filter(([, a]) => !a.slots || a.slots.includes(slot)).map(([id]) => id);

// Legendary Sets (GDD 8.8): one per Area, 6 pieces, full-set bonus only, playstyle-based,
// fixed stat bonus + one unique simple effect. Each set also gives every piece one fixed affix.
export const SETS = Object.freeze([
  { id: 'wildheart', area: 0, name: 'Wildheart', style: 'Sustain', fixedAffix: 'hpPct',
    bonus: { stats: { hp: 15 }, effect: { kind: 'lifesteal', value: 12 } }, text: 'HP +15% · ดูดเลือด 12% ของดาเมจ' },
  { id: 'prism', area: 1, name: 'Prism', style: 'Burst Damage', fixedAffix: 'matkPct',
    bonus: { stats: { atk: 10, matk: 10 }, effect: { kind: 'opener', value: 150 } }, text: 'ATK/MATK +10% · การโจมตีครั้งแรกของแต่ละ Wave +150%' },
  { id: 'sandstorm', area: 2, name: 'Sandstorm', style: 'Attack Speed', fixedAffix: 'aspdPct',
    bonus: { stats: { atk: 8 }, effect: { kind: 'aspd', value: 25 } }, text: 'ATK +8% · Attack Speed +25%' },
  { id: 'frostbite', area: 3, name: 'Frostbite', style: 'Boss Killer', fixedAffix: 'defPct',
    bonus: { stats: { def: 12, mdef: 12 }, effect: { kind: 'bossDmg', value: 35 } }, text: 'DEF/MDEF +12% · ดาเมจต่อบอส +35%' },
  { id: 'inferno', area: 4, name: 'Inferno', style: 'Execution', fixedAffix: 'atkPct',
    bonus: { stats: { atk: 12, matk: 12 }, effect: { kind: 'execute', value: 50 } }, text: 'ATK/MATK +12% · ดาเมจต่อศัตรู HP < 30% +50%' },
]);
export const getSet = (id) => SETS.find((s) => s.id === id);

const RARITY_PREFIX = { common: 'Worn', uncommon: 'Sturdy', epic: 'Heroic', legendary: 'Ancient' };
const AREA_SUFFIX = ['of the Woods', 'of Crystal', 'of the Dunes', 'of Frost', 'of Embers'];

export function itemName(item) {
  const base = item.slot === 'weapon' ? WEAPON_TYPES[item.kind].name : item.slot[0].toUpperCase() + item.slot.slice(1);
  if (item.set) return `${getSet(item.set).name} ${base}`;
  return `${RARITY_PREFIX[item.rarity]} ${base} ${AREA_SUFFIX[item.area] ?? ''}`.trim();
}
export const itemIcon = (item) => (item.slot === 'weapon' ? WEAPON_TYPES[item.kind].icon : SLOT_ICON[item.slot]);

/** Flat main stats of an item: depend on slot/weapon type, rarity and area (higher Area = stronger pool). */
export function itemMainStats(item) {
  const def = MAIN_STAT[item.slot];
  const stats = item.slot === 'weapon' ? [WEAPON_TYPES[item.kind].stat] : def.stats;
  const value = Math.round(def.base * PROTOTYPE.ITEM_RARITY_MULT[item.rarity] * PROTOTYPE.itemAreaMult(item.area));
  return Object.fromEntries(stats.map((s) => [s, value]));
}

export const rarityRank = (r) => RARITIES.indexOf(r);
