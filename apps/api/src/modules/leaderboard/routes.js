import { Router } from 'express';
import { store } from '../../store/index.js';
import { asyncHandler } from '../../middleware/index.js';

const router = Router();
router.get('/', asyncHandler(async (_req, res) => res.json({ rows: await store.leaderboard(20) })));
export default router;
