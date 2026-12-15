const rawCors = process.env.CORS_ORIGIN ?? 'http://localhost:5180';

export const config = {
  port: Number(process.env.API_PORT ?? 4100),
  corsOrigin: rawCors.includes(',') ? rawCors.split(',').map((s) => s.trim()).filter(Boolean) : rawCors,
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret',
  databaseUrl: process.env.DATABASE_URL || null,
  // Same switches as the web client (one .env): 'mainnet' | 'testnet' and 'devnet' | 'mainnet'.
  kubNetwork: process.env.VITE_KUB_NETWORK || 'mainnet',
  solCluster: process.env.VITE_SOLANA_CLUSTER || 'devnet',
  // Coin summon: price per summon in the chain's own coin (decimal, e.g. "5"). One price per chain, no default:
  // empty = not priced yet. Prices are never shared between chains.
  // TEST prices: 0.0001 per summon on each chain (set separately; change either one in .env when real prices are decided).
  coinPrice: { kub: process.env.COIN_PRICE_KUB ?? '0.0001', sol: process.env.COIN_PRICE_SOL ?? '0.0001' },
  // Where payments go. No default on purpose: the owner supplies it. Empty = coin summon stays closed.
  coinTreasury: { kub: process.env.COIN_TREASURY_KUB || null },
  coinConfirmations: Number(process.env.COIN_CONFIRMATIONS ?? 2),
};
