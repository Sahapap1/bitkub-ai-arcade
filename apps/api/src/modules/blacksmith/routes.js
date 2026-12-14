import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { createRng } from '@pwd/shared/utils';
import { enhanceHeroSchema, enhanceItemSchema, equipSchema, autoEquipSchema } from '@pwd/shared/validation';
import { enhanceHero, enhanceItem, equipItem, autoEquip, buyTeamSlot } from '@pwd/game-rules';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';
import { reply } from '../player/routes.js';

const router = Router();
router.use(requireAuth);
const rng = () => createRng(randomInt(2 ** 31));

router.post('/hero', validate(enhanceHeroSchema), asyncHandler((req, res) => reply(res, (p) => enhanceHero(p, req.body, rng()))));
router.post('/item', validate(enhanceItemSchema), asyncHandler((req, res) => reply(res, (p) => enhanceItem(p, req.body, rng()))));
router.post('/equip', validate(equipSchema), asyncHandler((req, res) => reply(res, (p) => equipItem(p, req.body))));
router.post('/auto-equip', validate(autoEquipSchema), asyncHandler((req, res) => reply(res, (p) => { autoEquip(p, req.body.heroUids); })));

router.post('/team-slot', asyncHandler((req, res) => reply(res, (p) => buyTeamSlot(p))));

export default router;
