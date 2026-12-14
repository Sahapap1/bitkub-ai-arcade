import { PROTOTYPE, EQUIPMENT_SLOTS } from '@pwd/shared/constants';
import { fail } from './errors.js';

/** Heroes deployed in an active run cannot change (their stats are in the run). */
export const isHeroLocked = (player, uid) => Boolean(player.run && player.run.team.some((h) => h.uid === uid));

export const findHero = (player, uid) => player.heroes.find((h) => h.uid === uid) ?? fail('HERO_NOT_FOUND', 'ไม่พบฮีโร่', 404);
export const findItem = (player, uid) => player.items.find((i) => i.uid === uid) ?? fail('ITEM_NOT_FOUND', 'ไม่พบอุปกรณ์', 404);
export const ownerOf = (player, itemUid) => player.heroes.find((h) => Object.values(h.equip).includes(itemUid)) ?? null;
export const equippedItems = (player, hero) => Object.values(hero.equip).filter(Boolean).map((uid) => player.items.find((i) => i.uid === uid)).filter(Boolean);

/**
 * Equip / unequip one slot, free of charge (GDD 8.9). Single ownership: an item worn by
 * another hero moves to this one.
 */
export function equipItem(player, { heroUid, slot, itemUid }) {
  if (!EQUIPMENT_SLOTS.includes(slot)) fail('BAD_SLOT', 'ช่องไม่ถูกต้อง');
  const hero = findHero(player, heroUid);
  if (isHeroLocked(player, heroUid)) fail('HERO_LOCKED', 'ฮีโร่อยู่ใน Run — หยุด Run ก่อนเปลี่ยนอุปกรณ์');
  if (itemUid === null) {
    hero.equip[slot] = null;
    return { movedFrom: null };
  }
  const item = findItem(player, itemUid);
  if (item.slot !== slot) fail('BAD_SLOT', 'อุปกรณ์นี้ใส่ช่องนี้ไม่ได้');
  const prev = ownerOf(player, itemUid);
  if (prev && prev.uid !== heroUid) {
    if (isHeroLocked(player, prev.uid)) fail('HERO_LOCKED', 'อุปกรณ์นี้ใส่อยู่กับฮีโร่ที่อยู่ใน Run');
    prev.equip[slot] = null;
  }
  hero.equip[slot] = itemUid;
  return { movedFrom: prev && prev.uid !== heroUid ? prev.uid : null };
}

export function lockItem(player, { itemUid, locked }) {
  findItem(player, itemUid).locked = locked;
}

/** Bulk Salvage (GDD 8.9). Locked or equipped items can't be selected. Reward is a placeholder. */
export function salvageItems(player, { itemUids }) {
  const unique = [...new Set(itemUids)];
  const items = unique.map((uid) => findItem(player, uid));
  items.forEach((i) => {
    if (i.locked) fail('ITEM_LOCKED', 'มีอุปกรณ์ที่ล็อกอยู่');
    if (ownerOf(player, i.uid)) fail('ITEM_EQUIPPED', 'มีอุปกรณ์ที่กำลังสวมใส่');
  });
  const gold = items.reduce((s, i) => s + PROTOTYPE.SALVAGE_GOLD[i.rarity], 0);
  const remove = new Set(unique);
  player.items = player.items.filter((i) => !remove.has(i.uid));
  player.gold += gold;
  return { salvaged: unique.length, gold };
}
