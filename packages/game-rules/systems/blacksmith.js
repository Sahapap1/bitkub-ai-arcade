import {
  MAX_PLUS, ENHANCE_SUCCESS, heroEnhanceGold, itemEnhanceGold, itemEnhanceStones, ITEM_SLOTS,
} from '@pwd/shared/constants';
import { getHeroDef } from '../data/heroes.js';
import { canUseWeapon } from '../data/items.js';
import { heroStats, powerScore } from './stats.js';
import { fail } from './errors.js';

export const enhanceChance = (plus) => ENHANCE_SUCCESS[plus] ?? 0;

/** A hero can't be changed while it is in a running Run (UI doc 3.3 / 5.0). */
export function isHeroLocked(player, heroUid) {
  return Boolean(player.run && player.run.team.some((h) => h.uid === heroUid));
}

const findHero = (player, uid) => player.heroes.find((h) => h.uid === uid) ?? fail('HERO_NOT_FOUND', 'ไม่พบฮีโร่', 404);
const findItem = (player, uid) => player.items.find((i) => i.uid === uid) ?? fail('ITEM_NOT_FOUND', 'ไม่พบไอเทม', 404);
const assertUnlocked = (player, uid) => { if (isHeroLocked(player, uid)) fail('HERO_LOCKED', 'ฮีโร่อยู่ใน Run ที่กำลังวิ่ง'); };

/** Valid duplicates to burn for a target: same hero, same Free/NFT kind, not the target, not in a Run. */
export function fodderFor(player, target) {
  return player.heroes
    .filter((h) => h.uid !== target.uid && h.heroId === target.heroId && h.nft === target.nft && !isHeroLocked(player, h.uid))
    .sort((a, b) => Number(player.team.includes(a.uid)) - Number(player.team.includes(b.uid)) || a.level - b.level || a.plus - b.plus);
}

/**
 * Hero +1 using one duplicate + Gold (UI doc 5.2). The duplicate is burned whether it
 * succeeds or not; its items go back to the inventory first. Mutates player.
 */
export function enhanceHero(player, { targetUid, fodderUid }, rng) {
  const target = findHero(player, targetUid);
  const fodder = findHero(player, fodderUid);
  assertUnlocked(player, targetUid);
  assertUnlocked(player, fodderUid);
  if (target.uid === fodder.uid) fail('BAD_FODDER', 'เลือกตัวซ้ำที่ไม่ใช่ตัวเดียวกัน');
  if (fodder.heroId !== target.heroId) fail('BAD_FODDER', 'ต้องเป็นฮีโร่ชนิดเดียวกัน');
  if (fodder.nft !== target.nft) fail('BAD_FODDER', 'Free Hero ใช้ตีบวก NFT Hero ไม่ได้ (และกลับกัน)');
  if (target.plus >= MAX_PLUS) fail('MAX_PLUS', 'ตีบวกสูงสุดแล้ว (+10)');
  const cost = heroEnhanceGold(target.plus);
  if (player.gold < cost) fail('NOT_ENOUGH_GOLD', 'Gold ไม่พอ');

  player.gold -= cost;
  // Burn the duplicate (unequip first, remove from team).
  player.heroes = player.heroes.filter((h) => h.uid !== fodder.uid);
  player.team = player.team.filter((uid) => uid !== fodder.uid);
  const success = rng() < enhanceChance(target.plus);
  if (success) target.plus += 1;
  return { success, plus: target.plus, cost, burned: fodder.uid };
}

/** Item +1 using enhancement stones + Gold (UI doc 5.3). Items can be enhanced while equipped. */
export function enhanceItem(player, { itemUid }, rng) {
  const item = findItem(player, itemUid);
  const owner = player.heroes.find((h) => Object.values(h.equip).includes(itemUid));
  if (owner) assertUnlocked(player, owner.uid);
  if (item.plus >= MAX_PLUS) fail('MAX_PLUS', 'ตีบวกสูงสุดแล้ว (+10)');
  const gold = itemEnhanceGold(item.plus);
  const stones = itemEnhanceStones(item.plus);
  if (player.gold < gold) fail('NOT_ENOUGH_GOLD', 'Gold ไม่พอ');
  if (player.stones < stones) fail('NOT_ENOUGH_STONES', 'วัตถุดิบตีบวกไม่พอ');
  player.gold -= gold;
  player.stones -= stones;
  const success = rng() < enhanceChance(item.plus);
  if (success) item.plus += 1;
  return { success, plus: item.plus, gold, stones };
}

/** Equip / unequip one slot (UI doc 5.4). Moving an item from another hero is allowed. */
export function equipItem(player, { heroUid, slot, itemUid }) {
  if (!ITEM_SLOTS.includes(slot)) fail('BAD_SLOT', 'ช่องไม่ถูกต้อง');
  const hero = findHero(player, heroUid);
  assertUnlocked(player, heroUid);
  if (itemUid === null) {
    hero.equip[slot] = null;
    return { movedFrom: null };
  }
  const item = findItem(player, itemUid);
  if (item.slot !== slot) fail('BAD_SLOT', 'ไอเทมนี้ใส่ช่องนี้ไม่ได้');
  if (slot === 'weapon' && !canUseWeapon(getHeroDef(hero.heroId).class, item.kind)) fail('CLASS_WEAPON', 'Class นี้ใช้อาวุธชนิดนี้ไม่ได้');
  const prevOwner = player.heroes.find((h) => h.uid !== heroUid && h.equip[slot] === itemUid);
  if (prevOwner) {
    assertUnlocked(player, prevOwner.uid);
    prevOwner.equip[slot] = null;
  }
  hero.equip[slot] = itemUid;
  return { movedFrom: prevOwner?.uid ?? null };
}

/** Picks the best free item for each slot (by power gain). Items worn by others are left alone. */
export function autoEquip(player, heroUids) {
  const items = new Map(player.items.map((i) => [i.uid, i]));
  for (const uid of heroUids) {
    const hero = findHero(player, uid);
    if (isHeroLocked(player, uid)) continue;
    const cls = getHeroDef(hero.heroId).class;
    for (const slot of ITEM_SLOTS) {
      const used = new Set(player.heroes.filter((h) => h.uid !== uid).map((h) => h.equip[slot]).filter(Boolean));
      const candidates = player.items.filter((i) => i.slot === slot && !used.has(i.uid) && (slot !== 'weapon' || canUseWeapon(cls, i.kind)));
      let best = hero.equip[slot];
      let bestScore = powerScore(heroStats(hero, items));
      for (const c of candidates) {
        const score = powerScore(heroStats({ ...hero, equip: { ...hero.equip, [slot]: c.uid } }, items));
        if (score > bestScore) { best = c.uid; bestScore = score; }
      }
      hero.equip[slot] = best;
    }
  }
}
