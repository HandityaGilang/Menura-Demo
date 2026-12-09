import { notFound } from 'next/navigation';
import { PublicMenu } from '@/components/public-menu';
import { findDemoBusiness } from '@/lib/demo';
import { getMenu } from '@/lib/menu';
import { browserDemoEnabled } from '@/lib/demo-mode';
import { browserMenu } from '@/lib/browser-demo';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Demo pesanan meja', robots: { index: false, follow: false } };

export default async function DemoMenuPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const browserDemo = browserDemoEnabled();
  if ((!browserDemo && process.env.DEMO_MODE !== 'true') || !findDemoBusiness(slug)) notFound();
  const data = browserDemo ? browserMenu(slug, true) : await getMenu(slug, undefined, true);
  if (!data) notFound();
  return <PublicMenu key={slug} data={data} demo browserDemo={browserDemo} />;
}

