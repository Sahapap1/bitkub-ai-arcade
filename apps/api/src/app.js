import express from 'express';
import cors from 'cors';
import { config } from './config/index.js';
import { store } from './store/index.js';
import { errorHandler, notFound } from './middleware/index.js';
import authRoutes from './modules/auth/routes.js';
import playerRoutes from './modules/player/routes.js';
import summonRoutes from './modules/summon/routes.js';
import heroRoutes from './modules/heroes/routes.js';
import equipmentRoutes from './modules/equipment/routes.js';
import runRoutes from './modules/runs/routes.js';
import leaderboardRoutes from './modules/leaderboard/routes.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '50kb' }));

  app.get('/health', (_req, res) => res.json({ ok: true, service: 'api', store: store.kind }));
  app.use('/auth', authRoutes);
  app.use('/player', playerRoutes);
  app.use('/summon', summonRoutes);
  app.use('/heroes', heroRoutes);
  app.use('/equipment', equipmentRoutes);
  app.use('/runs', runRoutes);
  app.use('/leaderboard', leaderboardRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
