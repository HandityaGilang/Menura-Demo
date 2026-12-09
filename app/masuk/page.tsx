import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { Login } from '@/components/login';
import { demoBusinesses, findDemoBusiness, isDemoRole } from '@/lib/demo';
import { browserDemoEnabled } from '@/lib/demo-mode';

export const metadata = { title: 'Masuk pengelola', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ demo?: string | string[]; kedai?: string | string[] }> }) {
  if (browserDemoEnabled()) redirect('/');
  const query = await searchParams;
  const demo = process.env.DEMO_MODE === 'true';
  const role = demo && typeof query.demo === 'string' && isDemoRole(query.demo) ? query.demo : undefined;
  const business = (typeof query.kedai === 'string' && findDemoBusiness(query.kedai)) || demoBusinesses[0];
  if (!role && await getUser()) redirect('/kelola');
  return <Login key={business.slug + ':' + (role || '')} demo={demo} business={business} initialRole={role} />;
}

