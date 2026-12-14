export const config = {
  port: Number(process.env.API_PORT ?? 4100),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5180',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret',
  databaseUrl: process.env.DATABASE_URL || null,
};
