import { databaseUrl, db } from '@/lib/db';
import { json } from '@/lib/http';
import { browserDemoEnabled } from '@/lib/demo-mode';

export const dynamic = 'force-dynamic';
export async function GET() {
  if (browserDemoEnabled()) return json({ status: 'ok', mode: 'browser-demo' });
  if (!databaseUrl) return json({ status: 'unavailable', reason: 'missing_database_url' }, 503);
  try {
    await db.$queryRaw`SELECT 1`;
  } catch {
    return json({ status: 'unavailable', reason: 'database_unreachable' }, 503);
  }
  try {
    await db.business.findFirst({ select: { id: true } });
    await db.order.findFirst({ select: { paymentMethod: true, paymentSimulatedAt: true } });
    return json({ status: 'ok' });
  } catch {
    return json({ status: 'unavailable', reason: 'database_schema_unavailable' }, 503);
  }
}

