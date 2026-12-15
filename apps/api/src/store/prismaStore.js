// MySQL store via Prisma. The player document lives in `state` (JSON); the bestWave column (v5.0: Stage 10 clears) and gold are
// copied into columns for admin queries. A normalized schema (Hero, Item, Run
// tables) is the job of the Data Design document (GDD 13, next steps).
export async function createPrismaStore() {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = globalThis.__pwdPrisma ?? new PrismaClient();
  if (!globalThis.__pwdPrisma) globalThis.__pwdPrisma = prisma;

  // Listings: indexed columns + the hero snapshot as JSON. State changes use conditional updates (updateMany ... count),
  // so two buyers - even on two serverless instances - can never both win the same listing.
  const toListing = (r) => ({
    id: r.id, sellerId: r.sellerId, sellerName: r.sellerName, heroId: r.heroId, rarity: r.rarity, hero: r.hero, price: r.price,
    status: r.status, settled: r.settled, buyerId: r.buyerId, createdAt: Number(r.createdAt), closedAt: r.closedAt == null ? null : Number(r.closedAt),
    currency: r.currency, priceWei: r.priceWei, sellerAddress: r.sellerAddress, reservedBy: r.reservedBy, txHash: r.txHash,
    reservedUntil: r.reservedUntil == null ? null : Number(r.reservedUntil),
  });
  const market = {
    async insert(l) {
      await prisma.marketListing.create({ data: { ...l, createdAt: BigInt(l.createdAt), closedAt: null, reservedUntil: null } });
      return l;
    },
    async get(id) { const r = await prisma.marketListing.findUnique({ where: { id } }); return r ? toListing(r) : null; },
    activeBy: (sellerId) => prisma.marketListing.count({ where: { sellerId, status: { in: ['active', 'reserved'] } } }),
    async listActive({ rarity, sort, limit }) {
      const rows = await prisma.marketListing.findMany({
        where: { status: { in: ['active', 'reserved'] }, ...(rarity ? { rarity } : {}) },
        orderBy: sort === 'new' ? [{ createdAt: 'desc' }] : [{ price: 'asc' }, { createdAt: 'desc' }],
        take: limit,
      });
      return rows.map(toListing);
    },
    async history(playerId, limit) {
      const rows = await prisma.marketListing.findMany({
        where: { OR: [{ sellerId: playerId }, { buyerId: playerId }] }, orderBy: { createdAt: 'desc' }, take: limit,
      });
      return rows.map(toListing);
    },
    async claimSold(id, buyerId, now) {
      const { count } = await prisma.marketListing.updateMany({ where: { id, status: 'active' }, data: { status: 'sold', buyerId, closedAt: BigInt(now) } });
      return count ? market.get(id) : null;
    },
    async reserve(id, buyerId, until, now) {
      const { count } = await prisma.marketListing.updateMany({
        where: {
          id, currency: 'kub',
          OR: [{ status: 'active' }, { status: 'reserved', reservedBy: buyerId }, { status: 'reserved', reservedUntil: { lte: BigInt(now) } }],
        },
        data: { status: 'reserved', reservedBy: buyerId, reservedUntil: BigInt(until) },
      });
      return count ? market.get(id) : null;
    },
    async release(id, buyerId) {
      const { count } = await prisma.marketListing.updateMany({ where: { id, status: 'reserved', reservedBy: buyerId }, data: { status: 'active', reservedBy: null, reservedUntil: null } });
      return count ? market.get(id) : null;
    },
    async completeKub(id, buyerId, txHash, now) {
      const { count } = await prisma.marketListing.updateMany({
        where: { id, status: 'reserved', reservedBy: buyerId },
        data: { status: 'sold', buyerId, txHash, settled: true, closedAt: BigInt(now), reservedBy: null, reservedUntil: null },
      });
      return count ? market.get(id) : null;
    },
    async cancel(id, sellerId, now) {
      const { count } = await prisma.marketListing.updateMany({
        where: { id, sellerId, OR: [{ status: 'active' }, { status: 'reserved', reservedUntil: { lte: BigInt(now) } }] },
        data: { status: 'cancelled', closedAt: BigInt(now), reservedBy: null, reservedUntil: null },
      });
      return count ? market.get(id) : null;
    },
    async unsettledFor(sellerId) {
      const rows = await prisma.marketListing.findMany({ where: { sellerId, status: 'sold', settled: false } });
      return rows.map(toListing);
    },
    async markSettled(id) {
      const { count } = await prisma.marketListing.updateMany({ where: { id, status: 'sold', settled: false }, data: { settled: true } });
      return count > 0;
    },
  };

  return {
    kind: 'mysql',
    market,
    async claimTx(key, playerId) {
      try {
        await prisma.paidTx.create({ data: { txKey: key, playerId } });
        return { ok: true };
      } catch (err) {
        if (err?.code === 'P2002') {
          const existing = await prisma.paidTx.findUnique({ where: { txKey: key }, select: { playerId: true } });
          return { ok: existing?.playerId === playerId };
        }
        throw err;
      }
    },
    async createChallenge(nonce, data, ttlMs) {
      const issuedAt = BigInt(data.issuedAt);
      const expiresAt = BigInt(data.issuedAt + ttlMs);
      if (Math.random() < 0.05) {
        await prisma.authChallenge.deleteMany({ where: { expiresAt: { lt: BigInt(Date.now()) } } }).catch(() => {});
      }
      await prisma.authChallenge.create({
        data: {
          nonce,
          kind: data.kind,
          playerId: data.playerId ?? null,
          chain: data.chain,
          address: data.address,
          issuedAt,
          expiresAt,
        },
      });
    },
    async takeChallenge(nonce) {
      try {
        const row = await prisma.authChallenge.delete({ where: { nonce } });
        if (Number(row.expiresAt) < Date.now()) return null;
        return {
          kind: row.kind,
          playerId: row.playerId,
          chain: row.chain,
          address: row.address,
          issuedAt: Number(row.issuedAt),
        };
      } catch (err) {
        if (err?.code === 'P2025') return null;
        throw err;
      }
    },
    async load(id) {
      const row = await prisma.player.findUnique({ where: { id } });
      return row ? row.state : null;
    },
    async findByWallet(chain, address) {
      const row = await prisma.player.findFirst({
        where: { state: { path: `$.wallets.${chain}.address`, equals: address } },
        select: { id: true },
      });
      return row?.id ?? null;
    },
    async save(player) {
      const data = { name: player.name, bestWave: player.stats?.clears ?? 0, gold: player.gold, state: player }; // v5.0: no Best Wave — the column keeps the number of Stage 10 clears
      await prisma.player.upsert({ where: { id: player.id }, update: data, create: { id: player.id, ...data } });
    },
  };
}
