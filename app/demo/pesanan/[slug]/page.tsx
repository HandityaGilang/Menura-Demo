import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { findDemoBusiness } from '@/lib/demo';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function DemoTrackingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (process.env.DEMO_MODE !== 'true' || !findDemoBusiness(slug)) notFound();
  const sample = await db.order.findFirst({
    where: { code: 'DEMO-' + slug.toUpperCase(), business: { slug, active: true } },
    select: { tracking: true }
  });
  if (!sample) notFound();
  redirect('/pesanan/' + sample.tracking);
}

