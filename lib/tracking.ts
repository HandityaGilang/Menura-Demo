import { db } from './db';

export const trackingPattern = /^[\w-]{32}$/;

export function getOrder(tracking: string) {
  return db.order.findUnique({
    where: { tracking }, select: {
      id: true, code: true, status: true, tableLabel: true, total: true, note: true, items: true, createdAt: true,
      paymentMethod: true, paymentSimulatedAt: true,
      events: { select: { status: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
      business: { select: { name: true, slug: true } }
    }
  });
}

