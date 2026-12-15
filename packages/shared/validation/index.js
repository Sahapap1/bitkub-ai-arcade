import { z } from 'zod';
import { ITEM_SLOTS, MAP_COUNT, MAX_TEAM_SLOTS, MARKET_MIN_PRICE, MARKET_MAX_PRICE } from '../constants/index.js';

const uid = z.string().min(1).max(64);

export const guestLoginSchema = z.object({ name: z.string().trim().min(1).max(20).optional() });
// v5.2: the team may be empty while the player rearranges it (the last squad keeps fighting meanwhile).
export const teamSchema = z.object({ heroUids: z.array(uid).max(MAX_TEAM_SLOTS) });
export const sellHeroSchema = z.object({ heroUid: uid });
export const sellItemSchema = z.object({ itemUid: uid });
export const summonSchema = z.object({ count: z.union([z.literal(1), z.literal(10)]) });
// One id per click: a repeated request with the same id returns the first result and never uses a 2nd coupon.
export const couponSummonSchema = z.object({ requestId: z.string().trim().min(8).max(64).regex(/^[A-Za-z0-9_-]+$/) });
// Coin summon (paid): the server decides price and rewards; the client only names the chain and the transaction.
export const coinSummonSchema = z.object({ chain: z.enum(['kub', 'sol']), count: z.union([z.literal(1), z.literal(10)]), txHash: z.string().trim().min(16).max(128) });
// Gold listing: { heroUid, price }. KUB listing: { heroUid, currency: 'kub', priceKub: '0.5' } (exact decimal text, never a float).
export const marketListSchema = z.union([
  z.object({ heroUid: uid, currency: z.literal('gold').optional(), price: z.number().int().min(MARKET_MIN_PRICE).max(MARKET_MAX_PRICE) }),
  z.object({ heroUid: uid, currency: z.literal('kub'), priceKub: z.string().trim().regex(/^\d{1,9}(\.\d{1,18})?$/) }),
]);
export const marketPaySchema = z.object({
  listingId: z.string().trim().min(4).max(40).regex(/^[A-Za-z0-9_-]+$/),
  txHash: z.string().trim().regex(/^0x[0-9a-fA-F]{64}$/),
});
export const marketIdSchema = z.object({ listingId: z.string().trim().min(4).max(40).regex(/^[A-Za-z0-9_-]+$/) });
export const enhanceHeroSchema = z.object({ targetUid: uid, fodderUid: uid });
export const enhanceItemSchema = z.object({ itemUid: uid });
export const equipSchema = z.object({ heroUid: uid, slot: z.enum(ITEM_SLOTS), itemUid: uid.nullable() });
export const autoEquipSchema = z.object({ heroUids: z.array(uid).min(1).max(12) });
// Switch map / mode (GDD v5.0 4.1): starts Stage 1 of that map at once.
export const startRunSchema = z.object({ mapIndex: z.number().int().min(0).max(MAP_COUNT - 1), nightmare: z.boolean().optional() });
export const settingsSchema = z.object({ sound: z.boolean().optional(), graphics: z.enum(['low', 'high']).optional() });

const walletChain = z.enum(['kub', 'sol']);
export const walletChallengeSchema = z.object({ chain: walletChain, address: z.string().trim().min(32).max(64) });
export const walletSignatureSchema = z.object({ nonce: z.string().min(8).max(64), signature: z.string().min(16).max(4096) });
