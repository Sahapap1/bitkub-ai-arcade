import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { randomId } from '@pwd/shared/utils';
import { guestLoginSchema } from '@pwd/shared/validation';
import { createPlayer, playerView } from '@pwd/game-rules';
import { config } from '../../config/index.js';
import { store } from '../../store/index.js';
import { asyncHandler, validate } from '../../middleware/index.js';

const router = Router();

// Guest login (UI doc 2.5 / GDD 6.6): play immediately, no wallet needed.
// Email login and wallet linking come later.
router.post('/guest', validate(guestLoginSchema), asyncHandler(async (req, res) => {
  const id = randomId('p', 16);
  const name = req.body.name ?? `Guest_${Math.floor(1000 + Math.random() * 9000)}`;
  const now = Date.now();
  const player = createPlayer({ id, name, now });
  await store.save(player);
  const token = jwt.sign({ sub: id }, config.jwtSecret, { expiresIn: '365d' });
  res.status(201).json({ token, player: playerView(player, now) });
}));

export default router;
