import {
  MAX_PLUS, ENHANCE_SUCCESS, heroEnhanceGold, itemEnhanceGold, ITEM_SLOTS,
} from '@pwd/shared/constants';
import { getHeroDef } from '../data/heroes.js';
import { canUseWeapon } from '../data/items.js';
import { heroStats, powerScore } from './stats.js';
import { fail } from './errors.js';

export const enhanceChance = (plus) => ENHANCE_SUCCESS[plus] ?? 0;

/** Heroes fighting in the current Run. */
export const inRun = (player, heroUid) => Boolean(player.run && player.run.team.some((h) => h.uid === heroUid));

/**
 * A hero in the team (or fighting in the current Run) can't be sold or burned as a duplicate:
 * take it out of the team first (GDD 4.3). Enhancing and equipping it is fine — the change
 * takes effect in the next Run.
 */
export function isHeroLocked(player, heroUid) {
  return player.team.includes(heroUid) || inRun(player, heroUid);
}

const findHero = (player, uid) => player.heroes.find((h) => h.uid === uid) ?? fail('HERO_NOT_FOUND', 'Hero not found', 404);
const findItem = (player, uid) => player.items.find((i) => i.uid === uid) ?? fail('ITEM_NOT_FOUND', 'Item not found', 404);

/** Valid duplicates to burn for a target: same hero, not the target, not in the team / Run. Lowest level first. */
export function fodderFor(player, target) {
  return player.heroes
    .filter((h) => h.uid !== target.uid && h.heroId === target.heroId && !isHeroLocked(player, h.uid))
    .sort((a, b) => a.level - b.level || a.plus - b.plus);
}

/**
 * Hero +1 using one duplicate + Gold (GDD 5.2). The duplicate NFT is burned whether it
 * succeeds or not; its items go back to the Bag. Works on heroes in the Run too (next Run).
 */
export function enhanceHero(player, { targetUid, fodderUid }, rng) {
  const target = findHero(player, targetUid);
  const fodder = findHero(player, fodderUid);
  if (target.uid === fodder.uid) fail('BAD_FODDER', 'Pick a different copy as the duplicate');
  if (fodder.heroId !== target.heroId) fail('BAD_FODDER', 'The duplicate must be the same hero');
  if (isHeroLocked(player, fodder.uid)) fail('HERO_LOCKED', 'The duplicate is in the team — remove it first');
  if (target.plus >= MAX_PLUS) fail('MAX_PLUS', 'Already at max (+10)');
  const cost = heroEnhanceGold(target.plus);
  if (player.gold < cost) fail('NOT_ENOUGH_GOLD', 'Not enough Gold');

  player.gold -= cost;
  // Burn the duplicate; its equipment simply stays in the Bag.
  player.heroes = player.heroes.filter((h) => h.uid !== fodder.uid);
  const success = rng() < enhanceChance(target.plus);
  if (success) target.plus += 1;
  return { success, plus: target.plus, cost, burned: fodder.uid };
}

/** Item +1 using Gold only (GDD 5.2, v3.0). Equipped items too (effect next Run). */
export function enhanceItem(player, { itemUid }, rng) {
  const item = findItem(player, itemUid);
  if (item.plus >= MAX_PLUS) fail('MAX_PLUS', 'Already at max (+10)');
  const gold = itemEnhanceGold(item.plus);
  if (player.gold < gold) fail('NOT_ENOUGH_GOLD', 'Not enough Gold');
  player.gold -= gold;
  const success = rng() < enhanceChance(item.plus);
  if (success) item.plus += 1;
  return { success, plus: item.plus, gold };
}

/** Equip / unequip one slot (GDD 5.2). Moving an item from another hero is allowed. Heroes in the Run: next Run. */
export function equipItem(player, { heroUid, slot, itemUid }) {
  if (!ITEM_SLOTS.includes(slot)) fail('BAD_SLOT', 'Invalid slot');
  const hero = findHero(player, heroUid);
  if (itemUid === null) {
    hero.equip[slot] = null;
    return { movedFrom: null };
  }
  const item = findItem(player, itemUid);
  if (item.slot !== slot) fail('BAD_SLOT', 'This item does not fit that slot');
  if (slot === 'weapon' && !canUseWeapon(getHeroDef(hero.heroId).class, item.kind)) fail('CLASS_WEAPON', 'This Class cannot use that weapon');
  const prevOwner = player.heroes.find((h) => h.uid !== heroUid && h.equip[slot] === itemUid);
  if (prevOwner) prevOwner.equip[slot] = null;
  hero.equip[slot] = itemUid;
  return { movedFrom: prevOwner?.uid ?? null };
}

/** Picks the best free item for each slot (by power gain). Items worn by others are left alone. */
export function autoEquip(player, heroUids) {
  const items = new Map(player.items.map((i) => [i.uid, i]));
  for (const uid of heroUids) {
    const hero = findHero(player, uid);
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
