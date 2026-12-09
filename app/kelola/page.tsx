import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getUser } from '@/lib/auth';
import { orderQueue, settings } from '@/lib/manage';
import { Dashboard, type DashboardData } from '@/components/dashboard';
import { browserDemoEnabled } from '@/lib/demo-mode';

export const metadata = { title: 'Ruang kerja', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';
export default async function DashboardPage() {
  if (browserDemoEnabled()) redirect('/');
  const user = await getUser();
  if (!user) redirect('/masuk');
  const [data, queue, requestHeaders] = await Promise.all([
    settings(user), user.businessId && user.business?.plan === 'PRO' && user.business.ordering ? orderQueue(user.businessId) : [],
    headers()
  ]);
  const origin = process.env.APP_ORIGIN || 'http://' + (requestHeaders.get('host') || 'localhost:3000');
  return <Dashboard initial={JSON.parse(JSON.stringify(data)) as DashboardData} initialQueue={JSON.parse(JSON.stringify(queue))} origin={origin} />;
}

