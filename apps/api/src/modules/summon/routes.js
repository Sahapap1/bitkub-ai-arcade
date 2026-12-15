import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { createRng } from '@pwd/shared/utils';
import { summonSchema, couponSummonSchema, coinSummonSchema } from '@pwd/shared/validation';
import { summon, redeemCoupon, grantPaidSummon, GameError } from '@pwd/game-rules';
import { GOLD_SUMMON_ENABLED } from '@pwd/shared/constants';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';
import { reply } from '../player/routes.js';
import { coinConfig, verifyKubPayment, claimPayment } from './coin.js';

const router = Router();
router.use(requireAuth);

// Gold summon (GDD 5.1, v3.0) is OFF while summons are coin-only (GOLD_SUMMON_ENABLED). Server-side randomness (VRF on-chain is ❓ TBD).
router.post('/', validate(summonSchema), asyncHandler((req, res) => {
  if (!GOLD_SUMMON_ENABLED) throw new GameError('GOLD_SUMMON_OFF', 'Summons now use free coupons or coins, not Gold.', 403);
  return reply(res, (p, now) => summon(p, req.body, createRng(randomInt(2 ** 31)), now));
}));

// Free coupon summon: Common heroes only. The server owns the coupons; the client only sends a per-click request id.
router.post('/coupon', validate(couponSummonSchema), asyncHandler((req, res) =>
  reply(res, (p, now) => redeemCoupon(p, req.body, createRng(randomInt(2 ** 31)), now))));

// Coin summon. Price and treasury come from the server. The client reports a transaction hash; the server checks it on the
// chain, claims it once, and only then rolls. Any failure before the grant changes nothing.
router.get('/coin', (req, res) => res.json(coinConfig()));
router.post('/coin', validate(coinSummonSchema), asyncHandler((req, res) => reply(res, async (p, now) => {
  const { chain, count, txHash } = req.body;
  if (chain !== 'kub') throw new GameError('COIN_CHAIN_UNSUPPORTED', 'Solana payments are not available yet. Use KUB.', 400);
  const key = `kub:${txHash.toLowerCase()}`;
  p.paidTxs ??= {};
  if (p.paidTxs[key]) return grantPaidSummon(p, { count, txKey: key }, null, now); // same payment again: same result, no new roll
  const linked = p.wallets?.kub?.address;
  if (!linked) throw new GameError('WALLET_NOT_LINKED', 'Link your KUB wallet to your game account first.', 400);
  const { hash } = await verifyKubPayment({ txHash, from: linked, count });
  await claimPayment('kub', hash, p.id);
  return grantPaidSummon(p, { count, txKey: `kub:${hash}` }, createRng(randomInt(2 ** 31)), now);
})));

export default router;
