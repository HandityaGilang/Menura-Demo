import { db } from './db';
import { findDemoBusiness } from './demo';
import { HttpError } from './http';

export function demoPaymentsEnabled(slug: string) {
  return process.env.DEMO_MODE === 'true' && Boolean(findDemoBusiness(slug));
}

export async function confirmDemoPayment(tracking: string) {
  return db.$transaction(async tx => {
    const order = await tx.order.findUnique({
      where: { tracking },
      select: {
        id: true, businessId: true, paymentMethod: true, paymentSimulatedAt: true,
        business: { select: { slug: true } }
      }
    });
    if (!order || !demoPaymentsEnabled(order.business.slug)) throw new HttpError(404, 'Pembayaran demo tidak ditemukan.');
    if (order.paymentMethod === 'CASH') throw new HttpError(409, 'Pesanan ini menggunakan pembayaran di kasir.');
    if (order.paymentSimulatedAt) return order.paymentSimulatedAt;

    const paidAt = new Date();
    const update = await tx.order.updateMany({
      where: {
        id: order.id, status: 'PENDING', paymentSimulatedAt: null,
        business: { slug: order.business.slug, active: true, ordering: true, plan: 'PRO' }
      },
      data: { paymentSimulatedAt: paidAt }
    });
    if (!update.count) {
      const current = await tx.order.findUnique({
        where: { id: order.id }, select: { paymentSimulatedAt: true }
      });
      if (current?.paymentSimulatedAt) return current.paymentSimulatedAt;
      throw new HttpError(409, 'Pembayaran demo untuk pesanan ini sudah tidak tersedia.');
    }
    await tx.audit.create({
      data: { businessId: order.businessId, action: 'order.payment.simulated', target: order.id }
    });
    return paidAt;
  });
}
