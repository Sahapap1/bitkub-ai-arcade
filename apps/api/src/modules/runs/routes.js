import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { randomId } from '@pwd/shared/utils';
import { startRunSchema, runSpeedSchema } from '@pwd/shared/validation';
import { startRun, changeRunSpeed, stopRun, collectRun } from '@pwd/game-rules';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';
import { reply } from '../player/routes.js';

const router = Router();
router.use(requireAuth);

// The server picks the seed and owns every result; the browser only replays it.
router.post('/', validate(startRunSchema), asyncHandler((req, res) => reply(res, (p) => {
  startRun(p, req.body, { now: Date.now(), seed: randomInt(2 ** 31), runId: randomId('r') });
})));
router.post('/speed', validate(runSpeedSchema), asyncHandler((req, res) => reply(res, (p) => { changeRunSpeed(p, req.body.speed, Date.now()); })));
// Stop after the Stage in progress (GDD 2.1).
router.post('/stop', asyncHandler((req, res) => reply(res, (p) => { stopRun(p, Date.now()); })));
// Move finished-battle rewards into the account; ends the run if it has stopped.
router.post('/collect', asyncHandler((req, res) => reply(res, (p) => ({ result: collectRun(p, Date.now()) }))));

export default router;
