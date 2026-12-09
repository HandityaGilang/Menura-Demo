import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { findDemoBusiness } from '@/lib/demo';
import { browserDemoEnabled } from '@/lib/demo-mode';
import { browserMenu, sampleBrowserOrder } from '@/lib/browser-demo';
import { BrowserDemoTracking } from '@/components/browser-demo-tracking';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function DemoTrackingPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ pesanan?: string }>;
}) {
  const { slug } = await params;
  if (browserDemoEnabled()) {
    const menu = browserMenu(slug, true);
    if (!menu) notFound();
    const { pesanan } = await searchParams;
    return <BrowserDemoTracking key={slug + ':' + (pesanan || '')} business={menu.business}
      sample={sampleBrowserOrder(menu)} orderId={pesanan} />;
  }
  if (process.env.DEMO_MODE !== 'true' || !findDemoBusiness(slug)) notFound();
  const sample = await db.order.findFirst({
    where: { code: 'DEMO-' + slug.toUpperCase(), business: { slug, active: true } },
    select: { tracking: true }
  });
  if (!sample) notFound();
  redirect('/pesanan/' + sample.tracking);
}

