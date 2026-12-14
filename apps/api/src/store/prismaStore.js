// MySQL store via Prisma. The player document lives in `state` (JSON); highestStage and gold are
// copied into columns for leaderboards and admin queries. A normalized schema (Hero, Item, Run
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
    async save(player) {
      const data = { name: player.name, highestStage: player.highestStage, gold: player.gold, state: player };
      await prisma.player.upsert({ where: { id: player.id }, update: data, create: { id: player.id, ...data } });
    },
    async leaderboard(limit) {
      return prisma.player.findMany({ select: { name: true, highestStage: true }, orderBy: { highestStage: 'desc' }, take: limit });
    },
  };
}
