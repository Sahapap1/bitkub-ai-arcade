import { Router } from 'express';
import { teamSchema, settingsSchema } from '@pwd/shared/validation';
import {
  playerView, setTeam, markHeroesSeen, markItemsSeen, dismissAway, syncPlayer,
} from '@pwd/game-rules';
import { withPlayer } from '../../store/index.js';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';

const router = Router();
router.use(requireAuth);

/**
 * Every request first brings the player up to "now": the Run is simulated, finished waves'
 * Gold / items / EXP go into the account (GDD 4.11) and AUTO restarts after a wipe (GDD 4.3).
 */
const reply = (res, fn) => withPlayer(res.req.playerId, (player) => {
  const now = Date.now();
  syncPlayer(player, now);
  const extra = fn(player, now) ?? {};
  return { ...extra, player: playerView(player, now) };
}).then((body) => res.json(body));

router.get('/', asyncHandler((req, res) => reply(res, () => {})));
router.put('/team', validate(teamSchema), asyncHandler((req, res) => reply(res, (p) => { setTeam(p, req.body.heroUids); })));
router.post('/seen', asyncHandler((req, res) => reply(res, (p) => { markHeroesSeen(p); })));
router.post('/items-seen', asyncHandler((req, res) => reply(res, (p) => { markItemsSeen(p); })));
router.post('/away-seen', asyncHandler((req, res) => reply(res, (p) => { dismissAway(p); })));
router.put('/settings', validate(settingsSchema), asyncHandler((req, res) => reply(res, (p) => { Object.assign(p.settings, req.body); })));

export { reply };
export default router;
