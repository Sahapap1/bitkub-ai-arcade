import express from 'express';
import cors from 'cors';
import { config } from './config/index.js';
import { store } from './store/index.js';
import { errorHandler, notFound } from './middleware/index.js';
import authRoutes from './modules/auth/routes.js';
import playerRoutes from './modules/player/routes.js';
import summonRoutes from './modules/summon/routes.js';
import blacksmithRoutes from './modules/blacksmith/routes.js';
import runRoutes from './modules/runs/routes.js';
import walletRoutes from './modules/wallet/routes.js';
import marketRoutes from './modules/market/routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '50kb' }));

  app.get('/health', (_req, res) => res.json({ ok: true, service: 'api', store: store.kind }));
  app.use('/auth', authRoutes);
  app.use('/player', playerRoutes);
  app.use('/summon', summonRoutes);
  app.use('/blacksmith', blacksmithRoutes);
  app.use('/runs', runRoutes);
  app.use('/wallet', walletRoutes);
  app.use('/market', marketRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

// Vercel's Express runtime can detect this file as the API entrypoint.
// Export a callable Express application as the default export for that runtime.
const app = createApp();
export default app;
