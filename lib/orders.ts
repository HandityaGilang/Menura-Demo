import { Prisma, type Status } from '@prisma/client';
import { db } from './db';
import { token, limitAttempt, digest } from './auth';
import { HttpError } from './http';
import { paymentMethods, statuses, type OrderLine, type Option } from './shared';
import { demoPaymentsEnabled } from './payments';
import { z } from 'zod';

export const createOrder = z.object({
  slug: z.string().max(64), tableToken: z.string().regex(/^[\w-]{32}$/), requestKey: z.uuid(),
  note: z.string().trim().max(240).default(''),
  paymentMethod: z.enum(paymentMethods).default('CASH'),
  items: z.array(z.object({
    productId: z.uuid(), quantity: z.number().int().min(1).max(20),
    variantId: z.string().max(48).nullable(),
    toppingIds: z.array(z.string().max(48)).max(12),
    note: z.string().trim().max(180).default('')
  })).min(1).max(25)
});

function resolveLines(data: z.infer<typeof createOrder>, products: {
  id: string; name: string; price: number; variants: Prisma.JsonValue; toppings: Prisma.JsonValue;
}[]): OrderLine[] {
  return data.items.map(item => {
    const product = products.find(product => product.id === item.productId);
    if (!product) throw new HttpError(409, 'Ada menu yang sudah tidak tersedia. Perbarui keranjang Anda.');
    const variants = product.variants as Option[];
    const variant = variants.find(option => option.id === item.variantId) ?? null;
    if ((variants.length > 0 && !variant) || (variants.length === 0 && item.variantId)) {
      throw new HttpError(409, 'Pilihan varian berubah. Perbarui keranjang Anda.');
    }
    const availableToppings = product.toppings as Option[];
    const toppings = [...new Set(item.toppingIds)].map(id => {
      const option = availableToppings.find(option => option.id === id);
      if (!option) throw new HttpError(409, 'Pilihan topping berubah. Perbarui keranjang Anda.');
      return option;
    });
    return {
      productId: product.id, quantity: item.quantity, name: product.name, variant, toppings, note: item.note,
      unitPrice: product.price + (variant?.price ?? 0) + toppings.reduce((total, option) => total + option.price, 0)
    };
  });
}

export async function submitOrder(data: z.infer<typeof createOrder>) {
  if (data.paymentMethod !== 'CASH' && !demoPaymentsEnabled(data.slug)) {
    throw new HttpError(403, 'Pembayaran digital demo tidak tersedia untuk kedai ini.');
  }
  const table = await db.diningTable.findFirst({
    where: { token: data.tableToken, active: true, business: { slug: data.slug, active: true, ordering: true, plan: 'PRO' } }
  });
  if (!table) throw new HttpError(403, 'Pindai QR meja yang aktif untuk memesan.');
  const key = { businessId: table.businessId, tableId: table.id, requestKey: data.requestKey };
  const byRequest = () => db.order.findUnique({ where: { businessId_tableId_requestKey: key } });
  const existing = await byRequest();
  if (existing) return existing;
  await limitAttempt('order:' + digest(data.tableToken), 30, 10);
  try {
    return await db.$transaction(async tx => {
      const current = await tx.diningTable.findFirst({
        where: { id: table.id, token: data.tableToken, active: true, business: { active: true, ordering: true, plan: 'PRO' } }
      });
      if (!current) throw new HttpError(403, 'QR meja ini sudah tidak aktif.');
      const products = await tx.product.findMany({
        where: { businessId: table.businessId, archived: false, available: true, id: { in: data.items.map(item => item.productId) } }
      });
      const items = resolveLines(data, products);
      const total = items.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
      if (total > 500_000_000) throw new HttpError(400, 'Total pesanan melebihi batas.');
      const order = await tx.order.create({ data: {
        ...key, tableLabel: current.label, code: token().slice(0, 10).toUpperCase(), tracking: token(),
        total, items, note: data.note, paymentMethod: data.paymentMethod, events: { create: { status: 'PENDING' } }
      } });
      await tx.audit.create({ data: { businessId: table.businessId, action: 'order.created', target: order.id } });
      return order;
    }, { isolationLevel: 'Serializable' });
  } catch (error) {
    const duplicate = await byRequest();
    if (duplicate) return duplicate;
    throw error;
  }
}

export function allowedStatus(from: Status, to: Status) {
  return (to === 'CANCELLED' && ['PENDING', 'ACCEPTED', 'PREPARING'].includes(from)) ||
    (to !== 'CANCELLED' && statuses.indexOf(to) === statuses.indexOf(from) + 1);
}

export function jakartaDay(day?: string) {
  const current = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const selected = day || current;
  const start = new Date(selected + 'T00:00:00+07:00');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(selected) || !Number.isFinite(start.getTime()) ||
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(start) !== selected) {
    throw new HttpError(400, 'Tanggal tidak valid.');
  }
  return { day: selected, start, end: new Date(start.getTime() + 86_400_000) };
}

