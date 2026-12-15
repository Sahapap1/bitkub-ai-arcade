import { Router } from 'express';
import { teamSchema, settingsSchema, sellHeroSchema, sellItemSchema } from '@pwd/shared/validation';
import {
  playerView, setTeam, markHeroesSeen, markItemsSeen, syncPlayer, sellHeroForGold, sellItemForGold,
} from '@pwd/game-rules';
import { withPlayer } from '../../store/index.js';
import { asyncHandler, requireAuth, validate } from '../../middleware/index.js';

const router = Router();
router.use(requireAuth);

/**
 * Every request first brings the player up to "now": the Run is simulated, finished waves'
 * Gold / items / EXP go into the account and, after Stage 10 or a wipe, Stage 1 starts again (GDD v5.0 4.1).
 */
const reply = (res, fn) => withPlayer(res.req.playerId, async (player) => {
  const now = Date.now();
  syncPlayer(player, now);
  const extra = (await fn(player, now)) ?? {}; // fn may be async (payment checks)
  return { ...extra, player: playerView(player, now) };
}).then((body) => res.json(body));

router.get('/', asyncHandler((req, res) => reply(res, () => {})));
router.put('/team', validate(teamSchema), asyncHandler((req, res) => reply(res, (p) => { setTeam(p, req.body.heroUids); })));
// [Sell for Gold] (GDD v5.2): any rarity, not in the team / not worn, never the last hero.
router.post('/sell-hero', validate(sellHeroSchema), asyncHandler((req, res) => reply(res, (p) => sellHeroForGold(p, req.body))));
router.post('/sell-item', validate(sellItemSchema), asyncHandler((req, res) => reply(res, (p) => sellItemForGold(p, req.body))));
router.post('/seen', asyncHandler((req, res) => reply(res, (p) => { markHeroesSeen(p); })));
router.post('/items-seen', asyncHandler((req, res) => reply(res, (p) => { markItemsSeen(p); })));
router.put('/settings', validate(settingsSchema), asyncHandler((req, res) => reply(res, (p) => { Object.assign(p.settings, req.body); })));

export { reply };
export default router;
