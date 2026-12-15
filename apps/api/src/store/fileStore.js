import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Dev store: one JSON document per player in apps/api/data/players.
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/players');
const file = (id) => path.join(DIR, `${id.replace(/[^a-zA-Z0-9_-]/g, '')}.json`);

const CLAIMS = path.join(DIR, '..', 'paid-tx.json');
const MARKET = path.join(DIR, '..', 'market.json');
const MARKET_KEEP_CLOSED = 500;
let marketQueue = Promise.resolve(); // every market read-modify-write runs alone, so a listing is claimed once
let claimQueue = Promise.resolve(); // one claim at a time, so two players can't take the same transaction
const challenges = new Map(); // nonce -> { kind, playerId, chain, address, issuedAt, expiresAt }
const MAX_PENDING_CHALLENGES = 5000;

// Dev market store: all listings in one JSON file, changed one operation at a time.
function marketOp(fn) {
  const run = marketQueue.then(async () => {
    let rows = [];
    try { rows = JSON.parse(await readFile(MARKET, 'utf8')); } catch (err) { if (err.code !== 'ENOENT') throw err; }
    const out = await fn(rows);
    if (out.changed) {
      const isOpen = (l) => l.status === 'active' || l.status === 'reserved';
      const open = rows.filter(isOpen);
      const closed = rows.filter((l) => !isOpen(l) || l.settled === false).sort((a, b) => b.closedAt - a.closedAt);
      const keep = [...open, ...closed.filter((l, i) => l.settled === false || i < MARKET_KEEP_CLOSED)];
      await mkdir(path.dirname(MARKET), { recursive: true });
      await writeFile(`${MARKET}.tmp`, JSON.stringify([...new Map(keep.map((l) => [l.id, l])).values()]));
      await rename(`${MARKET}.tmp`, MARKET);
    }
    return out.value;
  });
  marketQueue = run.catch(() => {});
  return run;
}

const marketStore = {
  insert: (listing) => marketOp((rows) => { rows.push(listing); return { changed: true, value: listing }; }),
  get: (id) => marketOp((rows) => ({ changed: false, value: rows.find((l) => l.id === id) ?? null })),
  activeBy: (sellerId) => marketOp((rows) => ({ changed: false, value: rows.filter((l) => (l.status === 'active' || l.status === 'reserved') && l.sellerId === sellerId).length })),
  listActive: ({ rarity, sort, limit }) => marketOp((rows) => {
    let list = rows.filter((l) => (l.status === 'active' || l.status === 'reserved') && (!rarity || l.rarity === rarity));
    list.sort(sort === 'new' ? (a, b) => b.createdAt - a.createdAt : (a, b) => a.price - b.price || b.createdAt - a.createdAt);
    return { changed: false, value: list.slice(0, limit) };
  }),
  /** The seller's own listings (active, sold, cancelled) and what the player bought, newest first. */
  history: (playerId, limit) => marketOp((rows) => ({
    changed: false,
    value: rows.filter((l) => l.sellerId === playerId || l.buyerId === playerId)
      .sort((a, b) => (b.closedAt ?? b.createdAt) - (a.closedAt ?? a.createdAt)).slice(0, limit),
  })),
  /** KUB listings: active (or an expired hold) -> reserved for this buyer. Another buyer's live hold blocks it. */
  reserve: (id, buyerId, until, now) => marketOp((rows) => {
    const l = rows.find((x) => x.id === id);
    if (!l || l.currency !== 'kub') return { changed: false, value: null };
    const held = l.status === 'reserved' && l.reservedUntil > now;
    if (!(l.status === 'active' || (l.status === 'reserved' && (!held || l.reservedBy === buyerId)))) return { changed: false, value: null };
    Object.assign(l, { status: 'reserved', reservedBy: buyerId, reservedUntil: until });
    return { changed: true, value: { ...l } };
  }),
  /** The holder gives the listing up: reserved -> active. */
  release: (id, buyerId) => marketOp((rows) => {
    const l = rows.find((x) => x.id === id);
    if (!l || l.status !== 'reserved' || l.reservedBy !== buyerId) return { changed: false, value: null };
    Object.assign(l, { status: 'active', reservedBy: null, reservedUntil: null });
    return { changed: true, value: { ...l } };
  }),
  /** The verified payment: reserved by this buyer -> sold, exactly once (an expired hold still counts while nobody else took it). */
  completeKub: (id, buyerId, txHash, now) => marketOp((rows) => {
    const l = rows.find((x) => x.id === id);
    if (!l || l.status !== 'reserved' || l.reservedBy !== buyerId) return { changed: false, value: null };
    Object.assign(l, { status: 'sold', buyerId, txHash, settled: true, closedAt: now, reservedBy: null, reservedUntil: null });
    return { changed: true, value: { ...l } };
  }),
  /** active -> sold, exactly once. Returns the listing, or null if someone else got there first. */
  claimSold: (id, buyerId, now) => marketOp((rows) => {
    const l = rows.find((x) => x.id === id);
    if (!l || l.status !== 'active') return { changed: false, value: null };
    Object.assign(l, { status: 'sold', buyerId, closedAt: now });
    return { changed: true, value: { ...l } };
  }),
  /** active -> cancelled, only by its seller. */
  cancel: (id, sellerId, now) => marketOp((rows) => {
    const l = rows.find((x) => x.id === id);
    const free = l && (l.status === 'active' || (l.status === 'reserved' && l.reservedUntil <= now));
    if (!free || l.sellerId !== sellerId) return { changed: false, value: null };
    Object.assign(l, { status: 'cancelled', closedAt: now, reservedBy: null, reservedUntil: null });
    return { changed: true, value: { ...l } };
  }),
  unsettledFor: (sellerId) => marketOp((rows) => ({ changed: false, value: rows.filter((l) => l.status === 'sold' && !l.settled && l.sellerId === sellerId) })),
  /** sold -> settled (the seller was paid), exactly once. */
  markSettled: (id) => marketOp((rows) => {
    const l = rows.find((x) => x.id === id);
    if (!l || l.status !== 'sold' || l.settled) return { changed: false, value: false };
    l.settled = true;
    return { changed: true, value: true };
  }),
};

export function createFileStore() {
  return {
    kind: 'file',
    market: marketStore,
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
