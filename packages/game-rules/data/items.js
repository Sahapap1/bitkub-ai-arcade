import { RARITIES, RARITY_STAT_MULT, WEAPONS_BY_CLASS } from '@pwd/shared/constants';

// Item names per kind (items are off-chain, UI doc 5.3). Rarity adds a prefix.
export const WEAPON_KINDS = Object.freeze({
  sword: { label: 'ดาบ', name: 'Sword', icon: '🗡' },
  axe: { label: 'ขวาน', name: 'Axe', icon: '🪓' },
  hammer: { label: 'ค้อน', name: 'Hammer', icon: '🔨' },
  swordShield: { label: 'ดาบ+โล่', name: 'Sword & Shield', icon: '🛡' },
  bow: { label: 'ธนู', name: 'Bow', icon: '🏹' },
  crossbow: { label: 'หน้าไม้', name: 'Crossbow', icon: '🎯' },
  staff: { label: 'ไม้เท้า', name: 'Staff', icon: '🪄' },
  scepter: { label: 'คทา', name: 'Scepter', icon: '⚚' },
  tome: { label: 'คัมภีร์', name: 'Tome', icon: '📖' },
  dagger: { label: 'มีดสั้น', name: 'Dagger', icon: '🔪' },
  claw: { label: 'กรงเล็บ', name: 'Claw', icon: '🦅' },
});
export const ARMOR = { label: 'เกราะ', name: 'Armor', icon: '🥋' };
export const BOOTS = { label: 'รองเท้า', name: 'Boots', icon: '👢' };

const PREFIX = { common: 'Worn', uncommon: 'Sturdy', rare: 'Fine', epic: 'Heroic', legendary: 'Ancient', mythic: 'Celestial' };

export const ALL_WEAPON_KINDS = Object.freeze([...new Set(Object.values(WEAPONS_BY_CLASS).flat())]);
export const canUseWeapon = (heroClass, kind) => WEAPONS_BY_CLASS[heroClass].includes(kind);

export function itemName(item) {
  const base = item.slot === 'weapon' ? WEAPON_KINDS[item.kind].name : item.slot === 'armor' ? ARMOR.name : BOOTS.name;
  return `${PREFIX[item.rarity]} ${base}`;
}

export function itemIcon(item) {
  return item.slot === 'weapon' ? WEAPON_KINDS[item.kind].icon : item.slot === 'armor' ? ARMOR.icon : BOOTS.icon;
}

/** Flat stats an item gives, including its +N enhancement (+10% per level). */
export function itemStats(item) {
  const m = RARITY_STAT_MULT[item.rarity] * (1 + 0.1 * item.plus);
  const ri = RARITIES.indexOf(item.rarity);
  if (item.slot === 'weapon') return { atk: Math.round(18 * m), crit: 1 + ri };
  if (item.slot === 'armor') return { hp: Math.round(140 * m), def: Math.round(9 * m) };
  return { spd: Math.round(4 + 2 * ri + item.plus), hp: Math.round(70 * m) };
}
