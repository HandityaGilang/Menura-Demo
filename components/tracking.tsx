'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Circle, Clock3, ReceiptText, Wallet } from 'lucide-react';
import { awaitingPayment, idr, paymentLabels, statusLabels, statuses, timeLabel, type Order } from '@/lib/shared';
import { api, Brand } from './ui';
import { DemoPayment } from './payment';
import { saveBrowserOrder } from '@/lib/browser-demo';

export function Tracking({ initial, token, justCreated, business, paymentEnabled, qrImage, browserDemo }: {
  initial: Order; token: string; justCreated: boolean; business: { name: string; slug: string };
  paymentEnabled: boolean; qrImage?: string; browserDemo?: boolean;
}) {
  const [order, setOrder] = useState(initial);
  const [connected, setConnected] = useState(true);
  const [menuPath, setMenuPath] = useState((browserDemo ? '/demo/menu/' : '/menu/') + business.slug);
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  useEffect(() => {
    const saved = sessionStorage.getItem('menura-return:' + business.slug);
    if (saved === '/' || saved === '/demo/menu/' + business.slug || saved?.startsWith('/menu/' + business.slug + '?meja=')) setMenuPath(saved);
  }, [business.slug]);
  useEffect(() => {
    if (browserDemo) return;
    const live = new EventSource('/api/track/' + token);
    live.onopen = () => setConnected(true);
    live.onerror = () => setConnected(false);
    live.onmessage = event => {
      const next = JSON.parse(event.data) as Order;
      setOrder(current => ({ ...next, paymentSimulatedAt: next.paymentSimulatedAt ?? current.paymentSimulatedAt }));
      if (['COMPLETED', 'CANCELLED'].includes(next.status)) live.close();
    };
    return () => live.close();
  }, [token, browserDemo]);
  const events = order.events ?? [];
  const steps = order.status === 'CANCELLED' ? events.map(event => event.status) : statuses.filter(status => status !== 'CANCELLED');
  const unpaid = awaitingPayment(order) && order.status !== 'CANCELLED';

  async function pay() {
    setPaying(true);
    setPaymentError('');
    try {
      if (browserDemo) {
        setOrder(saveBrowserOrder(business.slug, { ...order, paymentSimulatedAt: new Date().toISOString() }));
        return;
      }
      const result = await api<{ paymentSimulatedAt: string }>('/api/track/' + token + '/payment', 'POST');
      setOrder(current => ({ ...current, paymentSimulatedAt: result.paymentSimulatedAt }));
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : 'Simulasi pembayaran gagal. Coba lagi.');
    } finally { setPaying(false); }
  }

  function advanceDemo() {
    const status = statuses[statuses.indexOf(order.status) + 1];
    if (!status || status === 'CANCELLED') return;
    try {
      setOrder(saveBrowserOrder(business.slug, { ...order, status,
        events: [...events, { status, createdAt: new Date().toISOString() }] }));
      setPaymentError('');
    } catch { setPaymentError('Status simulasi tidak dapat disimpan di browser.'); }
  }

  return <>
    <header className="masthead"><Brand /><Link className="small-link" href={menuPath}><ArrowLeft size={15} /> Menu</Link></header>
    <main className="track-page workspace">
      {justCreated && order.paymentMethod === 'CASH' && <p className="form-success inline-icon"><Check size={16} /> Pesanan berhasil dikirim.</p>}
      <div className="track-heading">
        <span className="track-icon"><ReceiptText size={25} /></span>
        <h1>Pesanan Anda</h1>
        <p>{business.name} · Meja {order.tableLabel}</p>
        <strong>#{order.code}</strong>
      </div>
      {browserDemo && <p className="inline-alert">Simulasi di browser · {order.id === 'sample' ? 'Contoh pesanan' : 'Pesanan tersimpan di perangkat ini'}</p>}
      {!connected && <p className="inline-alert" role="status">Menyambungkan ulang pembaruan pesanan…</p>}
      {unpaid && <DemoPayment order={order} qrImage={qrImage} enabled={paymentEnabled} busy={paying} error={paymentError} onPay={pay} browserDemo={browserDemo} />}
      {order.paymentSimulatedAt && <p className="form-success inline-icon" role="status">
        <Check size={16} /> {paymentLabels[order.paymentMethod]} · Simulasi pembayaran berhasil
      </p>}
      {!unpaid && <section className="panel"><h2>Status pesanan</h2>
        <ol className="timeline">
          {steps.map(step => {
            const event = events.find(entry => entry.status === step);
            return <li key={step} aria-current={step === order.status ? 'step' : undefined} className={step === order.status ? 'current' : event ? 'done' : ''}>
              {step === order.status ? <Clock3 size={17} /> : event ? <Check size={17} /> : <Circle size={14} />}
              <span>{statusLabels[step]}</span>{event && <time>{timeLabel(event.createdAt)}</time>}
            </li>;
          })}
        </ol>
        {browserDemo && !['COMPLETED', 'CANCELLED'].includes(order.status) &&
          <button type="button" className="secondary" onClick={advanceDemo}>Simulasikan status berikutnya</button>}
        {!unpaid && paymentError && <p className="form-error" role="alert">{paymentError}</p>}
      </section>}
      <section className="panel"><h2>Ringkasan</h2>
        {order.items.map((item, index) => <div className="cart-line" key={index}><div><strong>{item.quantity} × {item.name}</strong>
          <small>{[item.variant?.label, ...item.toppings.map(option => option.label), item.note].filter(Boolean).join(' · ')}</small></div>
          <span>{idr(item.unitPrice * item.quantity)}</span></div>)}
        {order.note && <p className="muted">{order.note}</p>}
        <div className="total-row"><strong>Total</strong><strong>{idr(order.total)}</strong></div>
        {order.paymentMethod === 'CASH' && <p className="inline-alert inline-icon"><Wallet size={17} /> Bayar di kasir</p>}
      </section>
    </main>
  </>;
}

