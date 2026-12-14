import { Router } from 'express';
import { teamSchema, settingsSchema } from '@pwd/shared/validation';
import { playerView, setTeam, markHeroesSeen } from '@pwd/game-rules';
import { withPlayer } from '../../store/index.js';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';

const router = Router();
router.use(requireAuth);

const reply = (res, fn) => withPlayer(res.req.playerId, (player) => {
  const extra = fn(player) ?? {};
  return { ...extra, player: playerView(player, Date.now()) };
}).then((body) => res.json(body));

// Reading the player also advances the idle Run simulation up to "now" (GDD 5.5).
router.get('/', asyncHandler((req, res) => reply(res, () => {})));
router.put('/team', validate(teamSchema), asyncHandler((req, res) => reply(res, (p) => { setTeam(p, req.body.heroUids); })));
router.post('/seen', asyncHandler((req, res) => reply(res, (p) => { markHeroesSeen(p); })));
router.put('/settings', validate(settingsSchema), asyncHandler((req, res) => reply(res, (p) => { Object.assign(p.settings, req.body); })));

export { reply };
export default router;
