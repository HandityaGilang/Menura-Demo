export const statuses = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED', 'CANCELLED'] as const;
export type Status = typeof statuses[number];
export const statusLabels: Record<Status, string> = {
  PENDING: 'Menunggu', ACCEPTED: 'Diterima', PREPARING: 'Disiapkan',
  READY: 'Siap disajikan', SERVED: 'Disajikan', COMPLETED: 'Selesai', CANCELLED: 'Dibatalkan'
};
export const paymentMethods = ['CASH', 'QRIS', 'VIRTUAL_ACCOUNT', 'EWALLET'] as const;
export type PaymentMethod = typeof paymentMethods[number];
export const paymentLabels: Record<PaymentMethod, string> = {
  CASH: 'Bayar di kasir', QRIS: 'QRIS', VIRTUAL_ACCOUNT: 'Virtual Account', EWALLET: 'E-wallet'
};

export function awaitingPayment(order: { paymentMethod: PaymentMethod; paymentSimulatedAt: Date | string | null }) {
  return order.paymentMethod !== 'CASH' && !order.paymentSimulatedAt;
}
export const idr = (amount: number) => 'Rp' + amount.toLocaleString('id-ID');
export const timeLabel = (value: string) => new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit'
}).format(new Date(value)) + ' WIB';
export const dateLabel = (value: string) => new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric'
}).format(new Date(value));
export type Option = { id: string; label: string; price: number };
export type Category = { id: string; name: string; icon: string; position: number };
export type Product = {
  id: string; name: string; description: string; image: string; categoryId: string;
  price: number; available: boolean; featured: boolean; variants: Option[]; toppings: Option[];
};
export type Promotion = { id: string; title: string; description: string; image: string; active: boolean };
export type Business = {
  id: string; slug: string; name: string; tagline: string; location: string; hours: string;
  logo: string; cover: string; accent: string; template: 'EDITORIAL' | 'JAPANESE' | 'PLAYFUL';
  plan: 'BASIC' | 'PRO'; active: boolean; ordering: boolean; whatsapp: boolean; phone: string; reports: boolean;
};
export type MenuTable = { label: string; token: string };
export type MenuData = {
  business: Business; categories: Category[]; products: Product[]; promotions: Promotion[]; table: MenuTable | null;
  demoPayments: boolean;
};
export type OrderLine = {
  productId: string; name: string; quantity: number; variant: Option | null; toppings: Option[];
  note: string; unitPrice: number;
};
export type Order = {
  id: string; code: string; status: Status; tableLabel: string; note: string; total: number;
  paymentMethod: PaymentMethod; paymentSimulatedAt: string | null;
  createdAt: string; items: OrderLine[]; events?: { status: Status; createdAt: string }[];
};
export function newRequestKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-');
}

