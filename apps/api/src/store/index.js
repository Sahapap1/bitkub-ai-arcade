import { config } from '../config/index.js';
import { createFileStore } from './fileStore.js';
import { createPrismaStore } from './prismaStore.js';

export const store = config.databaseUrl ? await createPrismaStore() : createFileStore();

// Requests for the same player run one after another, so two clicks can't
// both spend the same Gold.
const queues = new Map();

/**
 * Loads a player, runs `fn(player)` (which may mutate it), saves it, and returns fn's result.
 */
export function withPlayer(id, fn) {
  const prev = queues.get(id) ?? Promise.resolve();
  const next = prev.then(async () => {
    const player = await store.load(id);
    if (!player) {
      const err = new Error('Player not found');
      err.status = 401;
      throw err;
    }
    const result = await fn(player);
    await store.save(player);
    return result;
  });
  const tail = next.catch(() => {});
  queues.set(id, tail);
  tail.then(() => { if (queues.get(id) === tail) queues.delete(id); });
  return next;
}
