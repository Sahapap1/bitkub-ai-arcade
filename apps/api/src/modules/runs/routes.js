import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { randomId } from '@pwd/shared/utils';
import { startRunSchema, runSpeedSchema } from '@pwd/shared/validation';
import { startRun, changeRunSpeed, stopRun, claimRun } from '@pwd/game-rules';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';
import { reply } from '../player/routes.js';

const router = Router();
router.use(requireAuth);

// The server picks the seed and owns the outcome; the browser only replays it.
router.post('/', validate(startRunSchema), asyncHandler((req, res) => reply(res, (p) => {
  startRun(p, req.body, { now: Date.now(), seed: randomInt(2 ** 31), runId: randomId('r') });
})));
router.post('/speed', validate(runSpeedSchema), asyncHandler((req, res) => reply(res, (p) => { changeRunSpeed(p, req.body.speed, Date.now()); })));
router.post('/stop', asyncHandler((req, res) => reply(res, (p) => ({ result: (stopRun(p, Date.now()), claimRun(p, Date.now())) }))));
router.post('/claim', asyncHandler((req, res) => reply(res, (p) => ({ result: claimRun(p, Date.now()) }))));

export default router;
