import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { createRng } from '@pwd/shared/utils';
import { summonSchema } from '@pwd/shared/validation';
import { summon } from '@pwd/game-rules';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';
import { reply } from '../player/routes.js';

const router = Router();
router.use(requireAuth);

// Server-side randomness only (VRF on-chain is ❓ TBD in GDD 5.1).
router.post('/', validate(summonSchema), asyncHandler((req, res) =>
  reply(res, (p) => summon(p, req.body, createRng(randomInt(2 ** 31)), Date.now()))));

export default router;
