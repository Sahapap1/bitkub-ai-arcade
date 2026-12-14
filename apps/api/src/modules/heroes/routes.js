import { Router } from 'express';
import { starUpgradeSchema } from '@pwd/shared/validation';
import { starUpgrade } from '@pwd/game-rules';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';
import { reply } from '../player/routes.js';

const router = Router();
router.use(requireAuth);

router.post('/star', validate(starUpgradeSchema), asyncHandler((req, res) => reply(res, (p) => starUpgrade(p, req.body))));

export default router;
