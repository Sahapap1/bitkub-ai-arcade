import { createApp } from '../apps/api/src/app.js';

const app = createApp();

/**
 * Vercel serverless entrypoint: strips the `/api` mount prefix before handing
 * the request to the Express app so routes match local dev (`/health`, `/auth`, ...).
 */
export default function handler(req, res) {
  if (req.url === '/api' || req.url.startsWith('/api/')) {
    req.url = req.url.slice(4) || '/';
  } else if (req.url.startsWith('/api?')) {
    req.url = `/${req.url.slice(4)}`;
  }
  return app(req, res);
}
