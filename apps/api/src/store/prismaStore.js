// MySQL store via Prisma. The player document lives in `state` (JSON); the bestWave column (v5.0: Stage 10 clears) and gold are
// copied into columns for admin queries. A normalized schema (Hero, Item, Run
// tables) is the job of the Data Design document (GDD 13, next steps).
export async function createPrismaStore() {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  return {
    kind: 'mysql',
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
