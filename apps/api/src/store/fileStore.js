import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Dev store: one JSON document per player in apps/api/data/players.
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/players');
const file = (id) => path.join(DIR, `${id.replace(/[^a-zA-Z0-9_-]/g, '')}.json`);

const CLAIMS = path.join(DIR, '..', 'paid-tx.json');
let claimQueue = Promise.resolve(); // one claim at a time, so two players can't take the same transaction
const challenges = new Map(); // nonce -> { kind, playerId, chain, address, issuedAt, expiresAt }
const MAX_PENDING_CHALLENGES = 5000;

export function createFileStore() {
  return {
    kind: 'file',
    async createChallenge(nonce, data, ttlMs) {
      const now = Date.now();
      for (const [n, c] of challenges) if (now > c.expiresAt) challenges.delete(n);
      if (challenges.size >= MAX_PENDING_CHALLENGES) {
        const err = new Error('Too many pending challenges');
        err.status = 429;
        throw err;
      }
      challenges.set(nonce, { ...data, expiresAt: data.issuedAt + ttlMs });
    },
    async takeChallenge(nonce) {
      const c = challenges.get(nonce);
      challenges.delete(nonce);
      if (!c || Date.now() > c.expiresAt) return null;
      return c;
    },
    /**
     * Claims a paid transaction (`chain:hash`) for one player, once and for all. Returns { ok: true } for the first
     * claimer (and again for the same player), { ok: false } if another player already owns it.
     */
    claimTx(key, playerId) {
      const run = claimQueue.then(async () => {
        let map = {};
        try { map = JSON.parse(await readFile(CLAIMS, 'utf8')); } catch (err) { if (err.code !== 'ENOENT') throw err; }
        if (map[key]) return { ok: map[key] === playerId };
        map[key] = playerId;
        await mkdir(path.dirname(CLAIMS), { recursive: true });
        await writeFile(`${CLAIMS}.tmp`, JSON.stringify(map));
        await rename(`${CLAIMS}.tmp`, CLAIMS);
        return { ok: true };
      });
      claimQueue = run.catch(() => {});
      return run;
    },
    async load(id) {
      try {
        return JSON.parse(await readFile(file(id), 'utf8'));
      } catch (err) {
        if (err.code === 'ENOENT') return null;
        throw err;
      }
    },
    /** Id of the player that linked this wallet, or null. Dev store: scans every save. */
    async findByWallet(chain, address) {
      let names = [];
      try { names = await readdir(DIR); } catch (err) { if (err.code !== 'ENOENT') throw err; }
      for (const name of names) {
        if (!name.endsWith('.json')) continue;
        try {
          const p = JSON.parse(await readFile(path.join(DIR, name), 'utf8'));
          if (p.wallets?.[chain]?.address === address) return p.id;
        } catch { /* skip unreadable files */ }
      }
      return null;
    },
    async save(player) {
      await mkdir(DIR, { recursive: true });
      const tmp = `${file(player.id)}.tmp`;
      await writeFile(tmp, JSON.stringify(player));
      await rename(tmp, file(player.id)); // atomic replace
    },
  };
}
