import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { randomId } from '@pwd/shared/utils';
import { startRunSchema } from '@pwd/shared/validation';
import { startRun, pausePlayerRun, resumePlayerRun } from '@pwd/game-rules';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';
import { reply } from '../player/routes.js';

const router = Router();
router.use(requireAuth);

// [▶ เข้าฟาร์มแมพนี้]: switch map / mode, Stage 1 at once (GDD v5.0 4.1). The server picks the seed; the browser replays it.
router.post('/', validate(startRunSchema), asyncHandler((req, res) => reply(res, (p, now) => {
  startRun(p, req.body, { now, seed: randomInt(2 ** 31), runId: randomId('r') });
})));
// Closing the page pauses the Run (no offline farming); opening it again resumes. Switching tabs does not pause.
router.post('/pause', asyncHandler((req, res) => reply(res, (p, now) => { pausePlayerRun(p, now); })));
router.post('/resume', asyncHandler((req, res) => reply(res, (p, now) => { resumePlayerRun(p, now); })));

export default router;
