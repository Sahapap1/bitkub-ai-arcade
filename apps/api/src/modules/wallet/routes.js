import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { walletChallengeSchema, walletSignatureSchema } from '@pwd/shared/validation';
import { walletAttachMessage } from '@pwd/shared/chains';
import { playerView, syncPlayer } from '@pwd/game-rules';
import { store, withPlayer } from '../../store/index.js';
import { asyncHandler, HttpError, requireAuth, validate } from '../../middleware/index.js';
import { normalizeKub, normalizeSol, verifyKub, verifySol } from './verify.js';

/**
 * Attach a wallet to the currently authenticated game account (one per chain).
 * The player signs an account-specific challenge and the server verifies it before writing `player.wallets[chain]`.
 * Existing attachments cannot be removed or replaced here. A wallet already owned by another account is refused.
 */
const router = Router();
router.use(requireAuth);

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const challenges = new Map(); // nonce -> { playerId, chain, address, issuedAt }

function sweep(now) {
  for (const [nonce, c] of challenges) if (now - c.issuedAt > CHALLENGE_TTL_MS) challenges.delete(nonce);
}

const normalize = (chain, address) => (chain === 'kub' ? normalizeKub(address) : normalizeSol(address));

const reply = (res, fn) => withPlayer(res.req.playerId, async (player) => {
  const now = Date.now();
  syncPlayer(player, now);
  await fn(player, now);
  return { player: playerView(player, now) };
}).then((body) => res.json(body));

router.post('/attach/challenge', validate(walletChallengeSchema), asyncHandler(async (req, res) => {
  const { chain } = req.body;
  const address = normalize(chain, req.body.address);
  if (!address) throw new HttpError(400, 'ที่อยู่ Wallet ไม่ถูกต้อง');
  const now = Date.now();
  sweep(now);
  const nonce = randomBytes(16).toString('hex');
  challenges.set(nonce, { playerId: req.playerId, chain, address, issuedAt: now });
  res.json({ nonce, message: walletAttachMessage({ chain, address, playerId: req.playerId, nonce, issuedAt: now }) });
}));

// Attachments run one at a time so two accounts can't claim the same wallet at once.
let linkQueue = Promise.resolve();
const serial = (fn) => {
  const next = linkQueue.then(fn);
  linkQueue = next.catch(() => {});
  return next;
};

router.post('/attach', validate(walletSignatureSchema), asyncHandler(async (req, res) => {
  const { nonce, signature } = req.body;
  const c = challenges.get(nonce);
  challenges.delete(nonce); // single use, even when the check fails
  if (!c || c.playerId !== req.playerId || Date.now() - c.issuedAt > CHALLENGE_TTL_MS) {
    throw new HttpError(400, 'คำขอหมดอายุ ลองเชื่อมใหม่อีกครั้ง');
  }
  const message = walletAttachMessage({ ...c, playerId: req.playerId, nonce });
  const ok = c.chain === 'kub' ? await verifyKub(c.address, message, signature) : verifySol(c.address, message, signature);
  if (!ok) throw new HttpError(400, 'ยืนยันลายเซ็นไม่ผ่าน กรุณาลองใหม่');

  await serial(async () => {
    const owner = await store.findByWallet(c.chain, c.address);
    if (owner && owner !== req.playerId) {
      const err = new HttpError(409, 'Wallet นี้ผูกกับบัญชีเกมอื่นอยู่แล้ว');
      err.code = 'WALLET_TAKEN';
      throw err;
    }
    await reply(res, (player) => {
      player.wallets ??= {};
      const current = player.wallets[c.chain];
      if (current && current.address !== c.address) {
        throw new HttpError(409, 'บัญชีนี้มี Wallet ของเครือข่ายนี้อยู่แล้ว ไม่สามารถเปลี่ยนผ่าน flow นี้ได้');
      }
      if (!current) player.wallets[c.chain] = { address: c.address, linkedAt: Date.now() };
    });
  });
}));

export default router;
