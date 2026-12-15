// MySQL store via Prisma. The player document lives in `state` (JSON); the bestWave column (v5.0: Stage 10 clears) and gold are
// copied into columns for admin queries. A normalized schema (Hero, Item, Run
// tables) is the job of the Data Design document (GDD 13, next steps).
export async function createPrismaStore() {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = globalThis.__pwdPrisma ?? new PrismaClient();
  if (!globalThis.__pwdPrisma) globalThis.__pwdPrisma = prisma;

  return {
    kind: 'mysql',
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
