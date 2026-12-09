import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

function requirePostgresUrl(name, required = true) {
  const value = process.env[name]?.trim();
  if (!value && !required) return;
  let url;
  try { url = new URL(value); } catch {}
  if (!url || !['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) {
    throw new Error('Set ' + name + ' to a valid PostgreSQL connection URL in Vercel Environment Variables.');
  }
  if (process.env.VERCEL === '1' && /^(?:localhost|127\..+|0\.0\.0\.0|\[::1\])$/i.test(url.hostname)) {
    throw new Error(name + ' points to localhost. Use your hosted PostgreSQL connection URL on Vercel.');
  }
}

function run(file, ...args) {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL(file, import.meta.url)), ...args], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Database setup failed. See the output above.');
}

try {
  const prisma = '../node_modules/prisma/build/index.js';
  if (process.env.MENURA_BROWSER_DEMO === 'true' ||
    (process.env.VERCEL === '1' && !process.env.DATABASE_URL?.trim() && !process.env.DATABASE_URL_POOLED?.trim())) {
    console.log('[MENURA] Building the browser demo without PostgreSQL.');
    run(prisma, 'generate');
    process.exit(0);
  }
  requirePostgresUrl('DATABASE_URL');
  requirePostgresUrl('DATABASE_URL_POOLED', false);
  const production = process.env.VERCEL_ENV === 'production';
  const seedDemo = production && process.env.MENURA_SEED_DEMO === 'true';
  if (seedDemo && process.env.DEMO_MODE !== 'true') {
    throw new Error('MENURA_SEED_DEMO requires DEMO_MODE=true. Use a dedicated demo database.');
  }
  run(prisma, 'generate');
  run(prisma, 'migrate', production ? 'deploy' : 'status');
  const [{ PrismaClient }, { PrismaPg }] = await Promise.all([import('@prisma/client'), import('@prisma/adapter-pg')]);
  const pooled = process.env.DATABASE_URL_POOLED?.trim();
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: pooled || process.env.DATABASE_URL.trim(), connectionTimeoutMillis: 5000 })
  });
  try {
    await db.business.findFirst({ select: { id: true } });
    await db.order.findFirst({ select: { paymentMethod: true, paymentSimulatedAt: true } });
  } catch {
    throw new Error('The application could not read the required PostgreSQL tables. Check ' +
      (pooled ? 'DATABASE_URL_POOLED' : 'DATABASE_URL') + ' and verify that it targets the migrated database.');
  } finally {
    await db.$disconnect();
  }
  if (seedDemo) run('../prisma/seed.cjs');
} catch (error) {
  console.error('[MENURA] ' + (error instanceof Error ? error.message : 'Database setup failed.'));
  process.exitCode = 1;
}
