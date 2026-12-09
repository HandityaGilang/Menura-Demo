import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const runtime = globalThis as typeof globalThis & { menuraDb?: PrismaClient };
export const db = runtime.menuraDb ?? new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 12 })
});
if (process.env.NODE_ENV !== 'production') runtime.menuraDb = db;

