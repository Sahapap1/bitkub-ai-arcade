import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { randomId } from '@pwd/shared/utils';
import { startRunSchema, runSpeedSchema, autoSchema, buffSchema } from '@pwd/shared/validation';
import { startRun, changeRunSpeed, setAuto, pickBuff, pausePlayerRun, resumePlayerRun } from '@pwd/game-rules';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';
import { reply } from '../player/routes.js';

const router = Router();
router.use(requireAuth);

// PLAY / start from a Checkpoint. The server picks the seed and owns the outcome; the browser replays it.
router.post('/', validate(startRunSchema), asyncHandler((req, res) => reply(res, (p, now) => {
  startRun(p, req.body, { now, seed: randomInt(2 ** 31), runId: randomId('r') });
})));
router.post('/speed', validate(runSpeedSchema), asyncHandler((req, res) => reply(res, (p, now) => { changeRunSpeed(p, req.body.speed, now); })));
router.post('/auto', validate(autoSchema), asyncHandler((req, res) => reply(res, (p) => { setAuto(p, req.body.auto); })));
router.post('/buff', validate(buffSchema), asyncHandler((req, res) => reply(res, (p) => pickBuff(p, req.body))));

// No offline play (GDD v4.1 9): the browser pauses the Run when the tab is hidden, and resumes on [▶ เล่นต่อ].
// Any request is a heartbeat; GET /player every HEARTBEAT_EVERY_MS keeps the Run going.
router.post('/pause', asyncHandler((req, res) => reply(res, (p, now) => { pausePlayerRun(p, now); })));
router.post('/resume', asyncHandler((req, res) => reply(res, (p, now) => { resumePlayerRun(p, now); })));

export default router;
