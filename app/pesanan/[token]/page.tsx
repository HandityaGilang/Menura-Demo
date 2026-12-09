import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { getOrder, trackingPattern } from '@/lib/tracking';
import { Tracking } from '@/components/tracking';
import type { Order } from '@/lib/shared';
import { demoPaymentsEnabled } from '@/lib/payments';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Lacak pesanan', robots: { index: false, follow: false } };
export default async function TrackingPage({ params, searchParams }: {
  params: Promise<{ token: string }>; searchParams: Promise<{ baru?: string }>;
}) {
  const { token } = await params;
  if (!trackingPattern.test(token)) notFound();
  const order = await getOrder(token);
  if (!order) notFound();
  const paymentEnabled = demoPaymentsEnabled(order.business.slug) && order.status === 'PENDING';
  const qrImage = paymentEnabled && order.paymentMethod === 'QRIS' && !order.paymentSimulatedAt
    ? await QRCode.toDataURL('MENURA DEMO QRIS ' + order.code, { width: 180, margin: 3 })
    : undefined;
  return <Tracking initial={JSON.parse(JSON.stringify(order)) as Order} business={order.business} token={token}
    justCreated={(await searchParams).baru === '1'} paymentEnabled={paymentEnabled} qrImage={qrImage} />;
}

