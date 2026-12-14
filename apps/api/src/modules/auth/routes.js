import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { randomId } from '@pwd/shared/utils';
import { guestLoginSchema } from '@pwd/shared/validation';
import { createPlayer, playerView, syncPlayer } from '@pwd/game-rules';
import { config } from '../../config/index.js';
import { store } from '../../store/index.js';
import { asyncHandler, validate } from '../../middleware/index.js';

const router = Router();

// Guest login: play immediately, no wallet needed. (❓ GDD 6.4 / 12.2: whether Guest stays
// once every hero is an NFT is still open.) Email login and wallet linking come later.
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

export default router;
