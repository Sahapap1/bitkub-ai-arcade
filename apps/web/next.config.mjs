import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// One .env for the whole monorepo (repo root), like the API uses.
const root = resolve(import.meta.dirname, '../..');
for (const f of ['.env', '.env.local']) {
  const p = resolve(root, f);
  if (existsSync(p)) process.loadEnvFile(p);
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@pwd/game-rules', '@pwd/shared'],
  turbopack: { root },
  outputFileTracingRoot: root,
};

export default nextConfig;
