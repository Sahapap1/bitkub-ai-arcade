import { RARITIES, RARITY_STAT_MULT, WEAPONS_BY_CLASS } from '@pwd/shared/constants';

// Items are off-chain (not NFT). 2 slots per hero: weapon + armor (GDD 5.2, v3.0).
export const WEAPON_KINDS = Object.freeze({
  sword: { label: 'ดาบ', name: 'Sword', icon: '🗡' },
  axe: { label: 'ขวาน', name: 'Axe', icon: '🪓' },
  hammer: { label: 'ค้อน', name: 'Hammer', icon: '🔨' },
  swordShield: { label: 'ดาบ+โล่', name: 'Sword & Shield', icon: '⚔' },
  bow: { label: 'ธนู', name: 'Bow', icon: '🏹' },
  crossbow: { label: 'หน้าไม้', name: 'Crossbow', icon: '🎯' },
  staff: { label: 'ไม้เท้า', name: 'Staff', icon: '🪄' },
  scepter: { label: 'คทา', name: 'Scepter', icon: '⚚' },
  tome: { label: 'คัมภีร์', name: 'Tome', icon: '📖' },
  dagger: { label: 'มีดสั้น', name: 'Dagger', icon: '🔪' },
  claw: { label: 'กรงเล็บ', name: 'Claw', icon: '🦅' },
});
export const ARMOR = { label: 'เกราะ', name: 'Armor', icon: '🛡' };
export const SLOT_LABEL = Object.freeze({ weapon: 'อาวุธ', armor: 'เกราะ' });

const PREFIX = { common: 'Worn', uncommon: 'Sturdy', rare: 'Fine', epic: 'Heroic', legendary: 'Ancient', mythic: 'Celestial' };

export const ALL_WEAPON_KINDS = Object.freeze([...new Set(Object.values(WEAPONS_BY_CLASS).flat())]);
export const canUseWeapon = (heroClass, kind) => WEAPONS_BY_CLASS[heroClass].includes(kind);
/** Classes that can use a weapon kind (for Bag details). */
export const classesForWeapon = (kind) => Object.entries(WEAPONS_BY_CLASS).filter(([, kinds]) => kinds.includes(kind)).map(([c]) => c);

export function itemName(item) {
  const base = item.slot === 'weapon' ? WEAPON_KINDS[item.kind].name : ARMOR.name;
  return `${PREFIX[item.rarity]} ${base}`;
}

export function itemIcon(item) {
  return item.slot === 'weapon' ? WEAPON_KINDS[item.kind].icon : ARMOR.icon;
}

/** Flat stats an item gives, including its +N enhancement (+10% per level). Weapon: ATK, CRIT, SPD · Armor: HP, DEF. */
export function itemStats(item) {
  const m = RARITY_STAT_MULT[item.rarity] * (1 + 0.1 * item.plus);
  const ri = RARITIES.indexOf(item.rarity);
  if (item.slot === 'weapon') return { atk: Math.round(18 * m), crit: 1 + ri, spd: Math.round(2 + ri + item.plus / 2) };
  return { hp: Math.round(160 * m), def: Math.round(10 * m) };
}
