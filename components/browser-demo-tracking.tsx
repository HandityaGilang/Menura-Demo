'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { browserOrders } from '@/lib/browser-demo';
import type { Order } from '@/lib/shared';
import { Tracking } from './tracking';
import { Empty } from './ui';

export function BrowserDemoTracking({ business, orderId, sample }: {
  business: { slug: string; name: string }; orderId?: string; sample: Order;
}) {
  const [order, setOrder] = useState<Order | null>();
  const [qrImage, setQrImage] = useState<string>();

  useEffect(() => {
    let active = true;
    try {
      const orders = browserOrders(business.slug);
      const current = orderId ? orders.find(entry => entry.id === orderId) : orders[0] || sample;
      setOrder(current ?? null);
      if (current?.paymentMethod === 'QRIS' && !current.paymentSimulatedAt) {
        void QRCode.toDataURL('MENURA DEMO QRIS ' + current.code, { width: 180, margin: 3 })
          .then(image => { if (active) setQrImage(image); }).catch(() => {});
      }
    } catch { setOrder(orderId ? null : sample); }
    return () => { active = false; };
  }, [business.slug, orderId, sample]);

  if (order === undefined) return <p className="workspace" role="status">Memuat pesanan demo…</p>;
  if (!order) return <main className="workspace">
    <Empty title="Pesanan demo tidak ditemukan" description="Buka dari browser tempat pesanan dibuat." />
    <Link href={'/demo/menu/' + business.slug} className="primary">Kembali ke menu</Link>
  </main>;
  return <Tracking initial={order} token={order.id} business={business} justCreated={false}
    paymentEnabled qrImage={qrImage} browserDemo />;
}
