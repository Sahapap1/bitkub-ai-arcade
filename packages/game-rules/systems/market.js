import { isNftRarity, MARKET_FEE_PCT, MARKET_MIN_PRICE, MARKET_MAX_PRICE, MARKET_KUB_MIN, MARKET_KUB_MAX } from '@pwd/shared/constants';
import { randomId, kubToWei, weiToKub } from '@pwd/shared/utils';
import { getHeroDef } from '../data/heroes.js';
import { emptyEquip } from '../data/items.js';
import { heroStats, powerScore } from './stats.js';
import { heroSellBlock } from './player.js';
import { fail } from './errors.js';

/**
 * Hero Market rules (Epic+ heroes, priced in Gold). Pure functions: the API owns the listing store and the locking.
 * Listing = escrow: the hero leaves the seller's roster and sits inside the listing until it is sold or cancelled, so a
 * hero can never be sold twice or used while listed. Gear is not part of a listing: it stays in the seller's Bag.
 */

/** What the seller receives: the price minus the market fee (rounded down in the market's favour). */
export const marketFee = (price) => Math.floor((price * MARKET_FEE_PCT) / 100); // Gold listings only: KUB goes straight to the seller
export const marketProceeds = (price) => price - marketFee(price);

/** Why a hero cannot be listed, or null. */
export function marketListBlock(player, hero) {
  if (!isNftRarity(getHeroDef(hero.heroId).rarity)) return 'Only Epic+ heroes can be sold on the Market';
  return heroSellBlock(player, hero);
}

/** Takes the hero out of the seller's roster and returns the new listing record (the caller stores it). */
export function listHero(player, { heroUid, price, currency = 'gold', priceKub }, now) {
  let priceWei = null;
  let sellerAddress = null;
  if (currency === 'kub') {
    // Paid straight to the seller's own linked KUB wallet, so the seller needs one. The address is fixed at listing time.
    sellerAddress = player.wallets?.kub?.address ?? fail('WALLET_NOT_LINKED', 'Link your KUB wallet to your game account before you list a hero for KUB.');
    const wei = kubToWei(priceKub ?? '');
    if (wei === null || wei < kubToWei(MARKET_KUB_MIN) || wei > kubToWei(MARKET_KUB_MAX)) {
      fail('BAD_PRICE', `Price must be between ${MARKET_KUB_MIN} and ${Number(MARKET_KUB_MAX).toLocaleString()} KUB`);
    }
    priceWei = wei.toString();
  } else if (currency !== 'gold' || !Number.isInteger(price) || price < MARKET_MIN_PRICE || price > MARKET_MAX_PRICE) {
    fail('BAD_PRICE', `Price must be between ${MARKET_MIN_PRICE.toLocaleString()} and ${MARKET_MAX_PRICE.toLocaleString()} Gold`);
  }
  const hero = player.heroes.find((h) => h.uid === heroUid) ?? fail('HERO_NOT_FOUND', 'Hero not found', 404);
  const block = marketListBlock(player, hero);
  if (block) fail('CANNOT_LIST', block);
  player.heroes = player.heroes.filter((h) => h.uid !== heroUid);
  return {
    id: randomId('m'),
    sellerId: player.id,
    sellerName: player.name,
    heroId: hero.heroId,
    rarity: getHeroDef(hero.heroId).rarity,
    hero: { level: hero.level, exp: hero.exp, plus: hero.plus, obtainedAt: hero.obtainedAt },
    currency,
    price: currency === 'kub' ? 0 : price,
    priceWei,
    sellerAddress,
    reservedBy: null,
    reservedUntil: null,
    txHash: null,
    status: 'active',
    settled: false,
    buyerId: null,
    createdAt: now,
    closedAt: null,
  };
}

const heroFromListing = (listing, now) => ({
  uid: randomId('h'), heroId: listing.heroId, level: listing.hero.level, exp: listing.hero.exp, plus: listing.hero.plus,
  equip: emptyEquip(), isNew: true, obtainedAt: listing.hero.obtainedAt ?? now,
});

/** The listing is cancelled: the hero goes back to its seller, level and + kept. */
export function returnListedHero(player, listing, now) {
  player.heroes.push(heroFromListing(listing, now));
}

/** The buyer pays the full price and receives the hero. Call it only after the listing was claimed atomically. */
export function checkBuy(player, listing) {
  if (listing.sellerId === player.id) fail('OWN_LISTING', 'You cannot buy your own hero', 400);
  if (listing.currency === 'kub') fail('WRONG_CURRENCY', 'This hero is sold for KUB: pay with your wallet', 400);
  if (player.gold < listing.price) fail('NOT_ENOUGH_GOLD', 'Not enough Gold', 400);
}
/** Gold listings charge the buyer here. KUB listings were already paid on the chain (the API verified it). */
export function receiveBoughtHero(player, listing, now) {
  if (listing.currency !== 'kub') player.gold -= listing.price;
  const hero = heroFromListing(listing, now);
  player.heroes.push(hero);
  return hero;
}

/** What the browser shows for one listing. `viewerId` marks the viewer's own listings. */
export function listingView(listing, viewerId) {
  const def = getHeroDef(listing.heroId);
  const hero = { ...listing.hero, heroId: listing.heroId, equip: emptyEquip() };
  return {
    id: listing.id,
    heroId: listing.heroId,
    name: def.name,
    cls: def.class,
    rarity: listing.rarity,
    level: listing.hero.level,
    plus: listing.hero.plus,
    power: powerScore(heroStats(hero)),
    currency: listing.currency ?? 'gold',
    price: listing.price,
    priceKub: listing.currency === 'kub' ? weiToKub(listing.priceWei) : null,
    fee: listing.currency === 'kub' ? 0 : marketFee(listing.price),
    proceeds: listing.currency === 'kub' ? listing.price : marketProceeds(listing.price),
    reserved: Boolean(listing.status === 'reserved' && listing.reservedUntil > Date.now()),
    reservedByMe: Boolean(listing.status === 'reserved' && listing.reservedBy === viewerId && listing.reservedUntil > Date.now()),
    txHash: listing.currency === 'kub' && listing.status === 'sold' ? listing.txHash : null,
    sellerName: listing.sellerName,
    status: listing.status,
    mine: listing.sellerId === viewerId,
    bought: listing.buyerId === viewerId,
    createdAt: listing.createdAt,
    closedAt: listing.closedAt,
  };
}
