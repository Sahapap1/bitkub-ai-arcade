import { Router } from 'express';
import { equipSchema, lockItemSchema, salvageSchema } from '@pwd/shared/validation';
import { equipItem, lockItem, salvageItems } from '@pwd/game-rules';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';
import { reply } from '../player/routes.js';

const router = Router();
router.use(requireAuth);

router.post('/equip', validate(equipSchema), asyncHandler((req, res) => reply(res, (p) => equipItem(p, req.body))));
router.post('/lock', validate(lockItemSchema), asyncHandler((req, res) => reply(res, (p) => { lockItem(p, req.body); })));
router.post('/salvage', validate(salvageSchema), asyncHandler((req, res) => reply(res, (p) => salvageItems(p, req.body))));

export default router;
