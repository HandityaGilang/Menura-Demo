'use client';

import { Banknote, Check, Landmark, QrCode, Wallet } from 'lucide-react';
import { idr, paymentLabels, paymentMethods, type Order, type PaymentMethod } from '@/lib/shared';

const icons = { CASH: Banknote, QRIS: QrCode, VIRTUAL_ACCOUNT: Landmark, EWALLET: Wallet };
const descriptions: Record<PaymentMethod, string> = {
  CASH: 'Bayar langsung di kedai',
  QRIS: 'Simulasi pindai kode',
  VIRTUAL_ACCOUNT: 'Simulasi transfer bank',
  EWALLET: 'Simulasi dompet digital'
};

export function PaymentPicker({ value, disabled, onChange }: {
  value: PaymentMethod; disabled: boolean; onChange: (method: PaymentMethod) => void;
}) {
  return <fieldset className="payment-picker" disabled={disabled}>
    <legend>Metode pembayaran</legend>
    <div className="payment-options">
      {paymentMethods.map(method => {
        const Icon = icons[method];
        return <label className="payment-option" key={method}>
          <Icon size={18} aria-hidden="true" />
          <span><strong>{paymentLabels[method]}</strong><small>{descriptions[method]}</small></span>
          <input type="radio" name="payment-method" value={method} checked={method === value} onChange={() => onChange(method)} />
        </label>;
      })}
    </div>
  </fieldset>;
}

export function DemoPayment({ order, qrImage, enabled, busy, error, onPay, browserDemo }: {
  order: Order; qrImage?: string; enabled: boolean; busy: boolean; error: string; onPay: () => void; browserDemo?: boolean;
}) {
  const Icon = icons[order.paymentMethod];
  return <section className="panel demo-payment" aria-labelledby="demo-payment-title">
    <div className="demo-payment-title">
      <span className="manage-icon"><Icon size={21} aria-hidden="true" /></span>
      <div><p className="payment-kicker">SIMULASI PEMBAYARAN</p><h2 id="demo-payment-title">{paymentLabels[order.paymentMethod]}</h2></div>
    </div>
    <div className="demo-payment-amount"><span>Total pembayaran</span><strong>{idr(order.total)}</strong></div>
    {order.paymentMethod === 'QRIS' && qrImage && <figure className="payment-qr">
      <img src={qrImage} width="152" height="152" alt="Kode contoh QRIS MENURA" />
      <figcaption>Kode contoh · hanya untuk demo</figcaption>
    </figure>}
    {order.paymentMethod === 'VIRTUAL_ACCOUNT' && <div className="payment-reference">
      <small>Nomor Virtual Account demo</small><code>DEMO-{order.code}</code>
    </div>}
    {order.paymentMethod === 'EWALLET' && <div className="payment-reference">
      <small>Dompet digital demo</small><strong>Referensi #{order.code}</strong>
    </div>}
    <p className="muted">{browserDemo ? 'Pembayaran ini hanya simulasi dan statusnya tersimpan di browser ini.'
      : 'Dana Anda tidak akan terpotong. Setelah simulasi berhasil, pesanan masuk ke dapur.'}</p>
    {enabled ? <button type="button" className="primary" disabled={busy} onClick={onPay}>
      <Check size={17} />{busy ? 'Memproses simulasi…' : 'Simulasikan pembayaran'}
    </button> : <p className="inline-alert">Simulasi pembayaran sedang tidak tersedia.</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}
