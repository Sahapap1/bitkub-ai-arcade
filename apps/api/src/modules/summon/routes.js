import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { createRng } from '@pwd/shared/utils';
import { summonSchema } from '@pwd/shared/validation';
import { summon } from '@pwd/game-rules';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';
import { reply } from '../player/routes.js';

const router = Router();
router.use(requireAuth);

// Gold only (GDD 5.1, v3.0). Server-side randomness (VRF on-chain is ❓ TBD).
router.post('/', validate(summonSchema), asyncHandler((req, res) =>
  reply(res, (p, now) => summon(p, req.body, createRng(randomInt(2 ** 31)), now))));

export default router;
