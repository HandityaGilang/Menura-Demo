import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const runtime = globalThis as typeof globalThis & { menuraDb?: PrismaClient };
export const databaseUrl = process.env.DATABASE_URL_POOLED?.trim() || process.env.DATABASE_URL?.trim();
export const db = runtime.menuraDb ?? new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl, max: process.env.VERCEL === '1' ? 3 : 12, connectionTimeoutMillis: 5000 })
});
if (process.env.NODE_ENV !== 'production') runtime.menuraDb = db;

