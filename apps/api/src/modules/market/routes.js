import { Router } from 'express';
import { z } from 'zod';
import { marketListSchema, marketIdSchema, marketPaySchema } from '@pwd/shared/validation';
import { kubNetwork } from '@pwd/shared/chains';
import { RARITIES, NFT_RARITIES, MARKET_FEE_PCT, MARKET_MIN_PRICE, MARKET_MAX_PRICE, MARKET_MAX_LISTINGS, MARKET_KUB_MIN, MARKET_KUB_MAX, MARKET_RESERVE_MS } from '@pwd/shared/constants';
import {
  GameError, listHero, returnListedHero, checkBuy, receiveBoughtHero, marketProceeds, listingView,
} from '@pwd/game-rules';
import { store, withPlayer } from '../../store/index.js';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';
import { reply } from '../player/routes.js';
import { config as appConfig } from '../../config/index.js';
import { verifyKubTransfer, claimPayment } from './pay.js';

/**
 * Hero Market: Epic+ heroes sold for Gold between players. The server owns everything: the price, the fee, who owns the hero.
 * Listing moves the hero into escrow; buying claims the listing atomically in the store (one winner), takes the Gold from the
 * buyer and hands over the hero; the seller's Gold is credited right after (and retried from /market/mine if that step failed).
 */
const router = Router();
router.use(requireAuth);

const store$ = () => {
  if (!store.market) throw new GameError('MARKET_OFF', 'The Market is not available on this server', 503);
  return store.market;
};

/** Pays the seller for every sold listing that is not settled yet. Safe to call any time: each listing pays once. */
async function settleProceeds(sellerId) {
  const pending = await store$().unsettledFor(sellerId);
  if (!pending.length) return 0;
  return withPlayer(sellerId, async (p) => {
    let total = 0;
    for (const l of pending) {
      if (await store$().markSettled(l.id)) { // the first caller wins, so the Gold is paid once
        const gold = marketProceeds(l.price);
        p.gold += gold;
        total += gold;
      }
    }
    return total;
  });
}

const config = () => ({
  kub: { min: MARKET_KUB_MIN, max: MARKET_KUB_MAX, chainId: kubNetwork(appConfig.kubNetwork).id, holdMinutes: MARKET_RESERVE_MS / 60000, ready: typeof store.claimTx === 'function' },
  feePct: MARKET_FEE_PCT, minPrice: MARKET_MIN_PRICE, maxPrice: MARKET_MAX_PRICE, maxListings: MARKET_MAX_LISTINGS, rarities: NFT_RARITIES });

const browseSchema = z.object({
  rarity: z.enum(RARITIES).optional(),
  sort: z.enum(['price', 'new']).optional(),
});

router.get('/', asyncHandler(async (req, res) => {
  const q = browseSchema.safeParse(req.query);
  if (!q.success) throw new GameError('BAD_QUERY', 'Bad filter', 400);
  const rows = await store$().listActive({ rarity: q.data.rarity, sort: q.data.sort ?? 'price', limit: 100 });
  res.json({ config: config(), listings: rows.map((l) => listingView(l, req.playerId)) });
}));

// My listings and history. Also pays the seller for anything sold since the last visit.
router.get('/mine', asyncHandler(async (req, res) => {
  const paid = await settleProceeds(req.playerId);
  const rows = await store$().history(req.playerId, 60);
  await reply(res, () => ({ paid, listings: rows.map((l) => listingView(l, req.playerId)) }));
}));

router.post('/list', validate(marketListSchema), asyncHandler((req, res) => reply(res, async (p, now) => {
  if ((await store$().activeBy(p.id)) >= MARKET_MAX_LISTINGS) {
    throw new GameError('TOO_MANY_LISTINGS', `You can have at most ${MARKET_MAX_LISTINGS} active listings`, 400);
  }
  const listing = listHero(p, req.body, now); // validates (Epic+, not in the team, not the last hero) and takes the hero out
  await store$().insert(listing);
  return { listing: listingView(listing, p.id) };
})));

router.post('/cancel', validate(marketIdSchema), asyncHandler((req, res) => reply(res, async (p, now) => {
  const listing = await store$().cancel(req.body.listingId, p.id, now); // only the seller, only while it is still active
  if (!listing) {
    const l = await store$().get(req.body.listingId);
    if (l?.status === 'reserved' && l.sellerId === p.id) throw new GameError('LISTING_RESERVED', 'A buyer is paying for this hero right now. Try again in a few minutes.', 409);
    throw new GameError('LISTING_GONE', 'This listing is no longer active', 409);
  }
  returnListedHero(p, listing, now);
  return { listing: listingView(listing, p.id) };
})));

// ---- KUB listings: reserve -> pay the seller's wallet -> verify on the chain -> hero handed over ----
// Reserving holds the listing for this buyer, so nobody else can pay for the same hero meanwhile.
router.post('/reserve', validate(marketIdSchema), asyncHandler((req, res) => reply(res, async (p, now) => {
  if (typeof store.claimTx !== 'function') throw new GameError('MARKET_KUB_UNAVAILABLE', 'KUB payments are not available on this server', 503);
  const mine = p.wallets?.kub?.address;
  if (!mine) throw new GameError('WALLET_NOT_LINKED', 'Link your KUB wallet to your game account first.', 400);
  const listing = await store$().get(req.body.listingId);
  if (!listing || listing.currency !== 'kub' || !['active', 'reserved'].includes(listing.status)) throw new GameError('LISTING_GONE', 'This hero was already sold or removed', 409);
  if (listing.sellerId === p.id) throw new GameError('OWN_LISTING', 'You cannot buy your own hero', 400);
  const held = await store$().reserve(listing.id, p.id, now + MARKET_RESERVE_MS, now);
  if (!held) throw new GameError('LISTING_RESERVED', 'Another player is paying for this hero right now. Try again in a few minutes.', 409);
  return { pay: { listingId: held.id, to: held.sellerAddress, valueWei: held.priceWei, chainId: kubNetwork(appConfig.kubNetwork).id, until: held.reservedUntil }, listing: listingView(held, p.id) };
})));

router.post('/release', validate(marketIdSchema), asyncHandler((req, res) => reply(res, async (p) => {
  const l = await store$().release(req.body.listingId, p.id); // only the holder, only before it is paid
  return { listing: l ? listingView(l, p.id) : null };
})));

router.post('/pay', validate(marketPaySchema), asyncHandler((req, res) => reply(res, async (p, now) => {
  const hash = req.body.txHash.toLowerCase();
  const listing = await store$().get(req.body.listingId);
  if (!listing || listing.currency !== 'kub') throw new GameError('LISTING_GONE', 'This listing does not exist', 404);
  // The same payment sent again after it already finished: same answer, nothing happens twice.
  if (listing.status === 'sold' && listing.buyerId === p.id && listing.txHash === hash) return { bought: { heroId: listing.heroId, replay: true } };
  if (listing.status !== 'reserved' || listing.reservedBy !== p.id) throw new GameError('RESERVATION_LOST', 'Your hold on this hero is gone. If you already paid, contact support with your transaction hash.', 409);
  const from = p.wallets?.kub?.address;
  if (!from) throw new GameError('WALLET_NOT_LINKED', 'Link your KUB wallet to your game account first.', 400);
  await verifyKubTransfer({ txHash: hash, from, to: listing.sellerAddress, minWei: listing.priceWei });
  await claimPayment(hash, listing.id);
  const done = await store$().completeKub(listing.id, p.id, hash, now); // atomic: only the holder completes
  if (!done) throw new GameError('RESERVATION_LOST', 'Your hold on this hero is gone. If you already paid, contact support with your transaction hash.', 409);
  const hero = receiveBoughtHero(p, done, now);
  return { bought: { heroUid: hero.uid, heroId: hero.heroId, priceKub: listingView(done, p.id).priceKub } };
})));

router.post('/buy', validate(marketIdSchema), asyncHandler(async (req, res) => {
  let sellerId = null;
  await reply(res, async (p, now) => {
    const listing = await store$().get(req.body.listingId);
    if (!listing || listing.status !== 'active') throw new GameError('LISTING_GONE', 'This hero was already sold or removed', 409);
    checkBuy(p, listing); // not your own, enough Gold: nothing has changed yet
    const won = await store$().claimSold(listing.id, p.id, now); // atomic: exactly one buyer gets it
    if (!won) throw new GameError('LISTING_GONE', 'This hero was already sold or removed', 409);
    const hero = receiveBoughtHero(p, won, now);
    sellerId = won.sellerId;
    return { bought: { heroUid: hero.uid, heroId: hero.heroId, price: won.price } };
  });
  if (sellerId) settleProceeds(sellerId).catch(() => {}); // a failure here is retried on the seller's next /market/mine
}));

export default router;
