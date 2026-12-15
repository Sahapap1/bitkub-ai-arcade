import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { randomId } from '@pwd/shared/utils';
import { randomBytes } from 'node:crypto';
import { guestLoginSchema, walletChallengeSchema, walletSignatureSchema } from '@pwd/shared/validation';
import { walletLoginMessage } from '@pwd/shared/chains';
import { createPlayer, playerView, syncPlayer } from '@pwd/game-rules';
import { config } from '../../config/index.js';
import { store, withPlayer } from '../../store/index.js';
import { asyncHandler, HttpError, validate } from '../../middleware/index.js';
import { normalizeKub, normalizeSol, verifyKub, verifySol } from '../wallet/verify.js';

const router = Router();

// Guest login: play immediately, no wallet needed. The signed wallet identity is attached separately from inside this account.
router.post('/guest', validate(guestLoginSchema), asyncHandler(async (req, res) => {
  const id = randomId('p', 16);
  const name = req.body.name ?? `Guest_${Math.floor(1000 + Math.random() * 9000)}`;
  const now = Date.now();
  const player = createPlayer({ id, name, now });
  syncPlayer(player, now); // AUTO is on: the first Run starts right away
  await store.save(player);
  const token = jwt.sign({ sub: id }, config.jwtSecret, { expiresIn: '365d' });
  res.status(201).json({ token, player: playerView(player, now) });
}));

/**
 * Sign in with a wallet that is already attached to a game account (recover the account after clearing the browser, or on
 * another device). The player proves they control the wallet by signing a one-time message; the server then finds the account
 * THAT WALLET WAS ATTACHED TO and issues a token for it. Nothing moves between accounts, and a wallet that is not attached
 * anywhere gets nothing (it must be linked from inside an account first).
 */
const LOGIN_TTL_MS = 5 * 60 * 1000;
const LOGIN_MAX_PENDING = 5000;
const loginChallenges = new Map(); // nonce -> { chain, address, issuedAt }
const hits = new Map(); // ip -> [timestamps] (tiny throttle: this route needs no login)

function throttle(req) {
  const now = Date.now();
  const list = (hits.get(req.ip) ?? []).filter((t) => now - t < 60_000);
  if (list.length >= 20) throw new HttpError(429, 'ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่');
  list.push(now);
  hits.set(req.ip, list);
  if (hits.size > 5000) for (const [ip, l] of hits) if (!l.some((t) => now - t < 60_000)) hits.delete(ip);
}

router.post('/wallet/challenge', validate(walletChallengeSchema), asyncHandler(async (req, res) => {
  throttle(req);
  const { chain } = req.body;
  const address = chain === 'kub' ? normalizeKub(req.body.address) : normalizeSol(req.body.address);
  if (!address) throw new HttpError(400, 'ที่อยู่ Wallet ไม่ถูกต้อง');
  const now = Date.now();
  for (const [n, c] of loginChallenges) if (now - c.issuedAt > LOGIN_TTL_MS) loginChallenges.delete(n);
  if (loginChallenges.size >= LOGIN_MAX_PENDING) throw new HttpError(429, 'ระบบไม่ว่าง ลองใหม่อีกครั้ง');
  const nonce = randomBytes(16).toString('hex');
  loginChallenges.set(nonce, { chain, address, issuedAt: now });
  res.json({ nonce, message: walletLoginMessage({ chain, address, nonce, issuedAt: now }) });
}));

router.post('/wallet/login', validate(walletSignatureSchema), asyncHandler(async (req, res) => {
  throttle(req);
  const { nonce, signature } = req.body;
  const c = loginChallenges.get(nonce);
  loginChallenges.delete(nonce); // single use, even when the check fails
  if (!c || Date.now() - c.issuedAt > LOGIN_TTL_MS) throw new HttpError(400, 'คำขอหมดอายุ ลองเซ็นใหม่อีกครั้ง');
  const message = walletLoginMessage({ ...c, nonce });
  const ok = c.chain === 'kub' ? await verifyKub(c.address, message, signature) : verifySol(c.address, message, signature);
  if (!ok) throw new HttpError(400, 'ยืนยันลายเซ็นไม่ผ่าน กรุณาลองใหม่');
  const id = await store.findByWallet(c.chain, c.address);
  if (!id) {
    const err = new HttpError(404, 'ยังไม่มีบัญชีเกมที่ผูกกับ Wallet นี้ กด Play as Guest แล้วผูก Wallet จากในเกมก่อน');
    err.code = 'NO_ACCOUNT';
    throw err;
  }
  const now = Date.now();
  const view = await withPlayer(id, (player) => { syncPlayer(player, now); return playerView(player, now); });
  const token = jwt.sign({ sub: id }, config.jwtSecret, { expiresIn: '365d' });
  res.json({ token, player: view });
}));

export default router;
