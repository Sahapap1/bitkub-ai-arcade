import { RARITIES, RARITY_STAT_MULT, WEAPONS_BY_CLASS, ITEM_SLOTS } from '@pwd/shared/constants';

// Items: 5 slots, 6 rarities (GDD v5.0 5.3). Only Epic+ items are NFTs (sellable on the Marketplace).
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
/** The 4 armour slots: name, icon and the stats they give (GDD v5.0 5.3). */
export const GEAR = Object.freeze({
  hat: { label: 'หมวก', name: 'Helm', icon: '🪖', stats: 'HP · CRIT RES' },
  shirt: { label: 'เสื้อ', name: 'Armor', icon: '🛡', stats: 'HP · DEF' },
  pants: { label: 'กางเกง', name: 'Greaves', icon: '👖', stats: 'HP · DEF · EVA' },
  shoes: { label: 'รองเท้า', name: 'Boots', icon: '🥾', stats: 'SPD · CRIT' },
});
export const SLOT_LABEL = Object.freeze({ weapon: 'อาวุธ', hat: 'หมวก', shirt: 'เสื้อ', pants: 'กางเกง', shoes: 'รองเท้า' });
export const SLOT_ICON = Object.freeze({ weapon: '⚔', hat: '🪖', shirt: '🛡', pants: '👖', shoes: '🥾' });
export const emptyEquip = () => Object.fromEntries(ITEM_SLOTS.map((s) => [s, null]));

const PREFIX = { common: 'Worn', uncommon: 'Sturdy', rare: 'Fine', epic: 'Heroic', legendary: 'Ancient', mythic: 'Celestial' };

export const ALL_WEAPON_KINDS = Object.freeze([...new Set(Object.values(WEAPONS_BY_CLASS).flat())]);
export const canUseWeapon = (heroClass, kind) => WEAPONS_BY_CLASS[heroClass].includes(kind);
/** Classes that can use a weapon kind (for Bag details). */
export const classesForWeapon = (kind) => Object.entries(WEAPONS_BY_CLASS).filter(([, kinds]) => kinds.includes(kind)).map(([c]) => c);
/** Can this hero class wear this item? Only weapons are limited by class. */
export const canWear = (heroClass, item) => item.slot !== 'weapon' || canUseWeapon(heroClass, item.kind);

export function itemName(item) {
  const base = item.slot === 'weapon' ? WEAPON_KINDS[item.kind].name : GEAR[item.slot].name;
  return `${PREFIX[item.rarity]} ${base}`;
}

export function itemIcon(item) {
  return item.slot === 'weapon' ? WEAPON_KINDS[item.kind].icon : GEAR[item.slot].icon;
}

/**
 * Flat stats an item gives, including its +N enhancement (+10% per level) ⚙️.
 * Weapon ATK·CRIT·SPD · Hat HP·CRIT RES · Shirt HP·DEF · Pants HP·DEF·EVA · Shoes SPD·CRIT.
 */
export function itemStats(item) {
  const m = RARITY_STAT_MULT[item.rarity] * (1 + 0.1 * item.plus);
  const ri = RARITIES.indexOf(item.rarity);
  switch (item.slot) {
    case 'weapon': return { atk: Math.round(18 * m), crit: 1 + ri, spd: Math.round(2 + ri + item.plus / 2) };
    case 'hat': return { hp: Math.round(70 * m), critRes: 2 + ri * 2 };
    case 'shirt': return { hp: Math.round(110 * m), def: Math.round(9 * m) };
    case 'pants': return { hp: Math.round(70 * m), def: Math.round(5 * m), eva: 1 + ri };
    case 'shoes': return { spd: Math.round(4 + ri * 1.5 + item.plus / 2), crit: 1 + ri };
    default: return {};
  }
}
