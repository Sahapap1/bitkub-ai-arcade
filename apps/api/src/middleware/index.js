import jwt from 'jsonwebtoken';
import { GameError } from '@pwd/game-rules';
import { config } from '../config/index.js';

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const validate = (schema) => (req, _res, next) => {
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) return next(new HttpError(400, 'Invalid request', parsed.error.flatten()));
  req.body = parsed.data;
  return next();
};

export const requireAuth = (req, _res, next) => {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Please log in'));
  try {
    req.playerId = jwt.verify(token, config.jwtSecret).sub;
    return next();
  } catch {
    return next(new HttpError(401, 'Session expired'));
  }
};

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const notFound = (req, _res, next) => next(new HttpError(404, `Not found: ${req.method} ${req.path}`));

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  if (err instanceof GameError) return res.status(err.status).json({ error: err.message, code: err.code });
  const status = err.status ?? 500;
  if (status >= 500) console.error(err);
  return res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message, code: err.code, details: err.details });
};
