import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from './db';
import { hashPassword, token, type getUser } from './auth';
import { HttpError } from './http';
import { allowedStatus, jakartaDay } from './orders';
import { awaitingPayment, statuses } from './shared';

type Operator = NonNullable<Awaited<ReturnType<typeof getUser>>>;
const id = z.uuid();
const name = z.string().trim().min(1).max(80);
const text = z.string().trim().max(240);
const asset = z.string().max(150).regex(/^\/(?:assets\/(?:food|brand)\/[a-z0-9-]+\.(?:webp|svg)|media\/[a-f0-9-]{36})$/);
const files = ['cover', 'kopi', 'ayam', 'matcha', 'toast', 'lychee', 'promo'];
const logos = ['senja', 'komorebi', 'ceria'];
const slug = z.string().min(3).max(64).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const password = z.string().min(12).max(128);
const email = z.email().max(150).transform(value => value.toLowerCase());
const template = z.enum(['EDITORIAL', 'JAPANESE', 'PLAYFUL']);
const option = z.object({ id: z.string().min(1).max(48), label: name, price: z.number().int().min(0).max(250000) });
const options = z.array(option).max(12).refine(values => new Set(values.map(value => value.id)).size === values.length);
const scope = {
  name, tagline: text, location: text, hours: text, logo: asset, cover: asset, accent: z.string().regex(/^#[a-fA-F0-9]{6}$/),
  template, phone: z.string().regex(/^(?:62\d{7,14})?$/)
};

export const mutation = z.discriminatedUnion('action', [
  z.object({ action: z.literal('category.save'), id: id.optional(), name, icon: z.enum(['coffee', 'meal', 'drink', 'snack', 'grid']), position: z.number().int().min(0).max(1000) }),
  z.object({ action: z.literal('category.delete'), id }),
  z.object({ action: z.literal('product.save'), id: id.optional(), name, description: text, image: asset,
    categoryId: id, price: z.number().int().min(0).max(50_000_000), available: z.boolean(), featured: z.boolean(), variants: options, toppings: options }),
  z.object({ action: z.literal('product.archive'), id }),
  z.object({ action: z.literal('product.availability'), id, available: z.boolean() }),
  z.object({ action: z.literal('promotion.save'), id: id.optional(), title: name, description: text, image: asset, active: z.boolean() }),
  z.object({ action: z.literal('promotion.delete'), id }),
  z.object({ action: z.literal('table.save'), id: id.optional(), label: z.string().trim().min(1).max(25), active: z.boolean() }),
  z.object({ action: z.literal('table.rotate'), id }),
  z.object({ action: z.literal('staff.save'), id: id.optional(), name, email, password: password.optional(), active: z.boolean() }),
  z.object({ action: z.literal('branding.save'), ...scope }),
  z.object({ action: z.literal('order.status'), id, status: z.enum(statuses) }),
  z.object({ action: z.literal('business.save'), id: id.optional(), slug, name, active: z.boolean(), template,
    plan: z.enum(['BASIC', 'PRO']), ordering: z.boolean(), whatsapp: z.boolean(), reports: z.boolean(),
    ownerName: name.optional(), ownerEmail: email.optional(), ownerPassword: password.optional() }),
  z.object({ action: z.literal('account.active'), id, active: z.boolean() })
]);
export type Mutation = z.input<typeof mutation>;

async function ownAsset(tx: Prisma.TransactionClient, businessId: string, image: string) {
  if (image.startsWith('/media/')) {
    if (await tx.media.findFirst({ where: { id: image.slice(7), businessId } })) return;
  } else if (files.some(file => image === '/assets/food/' + file + '.webp') || logos.some(logo => image === '/assets/brand/' + logo + '.svg')) return;
  throw new HttpError(400, 'Gambar tidak tersedia untuk bisnis ini.');
}

export async function change(operator: Operator, input: z.output<typeof mutation>) {
  const { action } = input;
  const global = action === 'business.save' || action === 'account.active';
  const staff = action === 'product.availability' || action === 'order.status';
  if (global ? operator.role !== 'ADMIN' : operator.role !== 'OWNER' && !(staff && operator.role === 'STAFF')) {
    throw new HttpError(403, 'Anda tidak memiliki akses untuk tindakan ini.');
  }
  if (action === 'order.status' && (operator.business?.plan !== 'PRO' || !operator.business.ordering)) {
    throw new HttpError(403, 'Fitur pesanan belum aktif.');
  }
  const staffPassword = input.action === 'staff.save' && input.password ? await hashPassword(input.password) : undefined;
  const ownerPassword = input.action === 'business.save' && !input.id && input.ownerPassword ? await hashPassword(input.ownerPassword) : undefined;
  return db.$transaction(async tx => {
    let businessId = operator.businessId;
    let target = 'id' in input ? input.id : undefined;
    if (input.action === 'business.save') {
      const { id, action: _, ownerName, ownerEmail, ownerPassword: secret, ...details } = input;
      if (id) {
        const record = await tx.business.update({ where: { id }, data: details });
        if (!record.active) await tx.session.deleteMany({ where: { user: { businessId: id } } });
        target = businessId = record.id;
      } else {
        if (!ownerName || !ownerEmail || !ownerPassword || !secret) throw new HttpError(400, 'Lengkapi data akun pemilik.');
        const record = await tx.business.create({
          data: { ...details, users: { create: { name: ownerName, email: ownerEmail, password: ownerPassword, role: 'OWNER' } } }
        });
        target = businessId = record.id;
      }
    } else if (input.action === 'account.active') {
      const account = await tx.user.findFirst({ where: { id: input.id, role: { not: 'ADMIN' } } });
      if (!account) throw new HttpError(404, 'Akun tidak ditemukan.');
      await tx.user.update({ where: { id: account.id }, data: { active: input.active } });
      if (!input.active) await tx.session.deleteMany({ where: { userId: account.id } });
      businessId = account.businessId;
    } else {
      if (!businessId) throw new HttpError(403, 'Bisnis tidak ditemukan.');
      const where = { id: target, businessId };
      switch (input.action) {
        case 'category.save': {
          const { id, action: _, ...data } = input;
          target = (id ? await tx.category.update({ where: { id, businessId }, data })
            : await tx.category.create({ data: { ...data, businessId } })).id;
          break;
        }
        case 'category.delete': {
          if (await tx.product.count({ where: { categoryId: input.id, businessId, archived: false } })) {
            throw new HttpError(409, 'Pindahkan atau arsipkan produk di kategori ini sebelum menghapus.');
          }
          await tx.product.deleteMany({ where: { categoryId: input.id, businessId, archived: true } });
          await tx.category.delete({ where: { id: input.id, businessId } });
          break;
        }
        case 'product.save': {
          const { id, action: _, ...data } = input;
          if (!await tx.category.findFirst({ where: { id: data.categoryId, businessId } })) throw new HttpError(400, 'Kategori tidak ditemukan.');
          await ownAsset(tx, businessId, data.image);
          target = (id ? await tx.product.update({ where: { id, businessId, archived: false }, data })
            : await tx.product.create({ data: { ...data, businessId } })).id;
          break;
        }
        case 'product.archive':
          await tx.product.update({ where: { id: input.id, businessId, archived: false }, data: { archived: true } });
          break;
        case 'product.availability':
          await tx.product.update({ where: { id: input.id, businessId, archived: false }, data: { available: input.available } });
          break;
        case 'promotion.save': {
          const { id, action: _, ...data } = input;
          await ownAsset(tx, businessId, data.image);
          target = (id ? await tx.promotion.update({ where: { id, businessId }, data })
            : await tx.promotion.create({ data: { ...data, businessId } })).id;
          break;
        }
        case 'promotion.delete':
          await tx.promotion.delete({ where: { id: input.id, businessId } });
          break;
        case 'table.save': {
          const { id, action: _, ...data } = input;
          target = (id ? await tx.diningTable.update({ where: { id, businessId }, data })
            : await tx.diningTable.create({ data: { ...data, businessId, token: token() } })).id;
          break;
        }
        case 'table.rotate':
          await tx.diningTable.update({ where: { id: input.id, businessId }, data: { token: token() } });
          break;
        case 'staff.save': {
          const { id, action: _, password: __, ...data } = input;
          if (id) {
            await tx.user.update({ where: { id, businessId, role: 'STAFF' },
              data: { ...data, ...(staffPassword ? { password: staffPassword } : {}) } });
            if (staffPassword || !data.active) await tx.session.deleteMany({ where: { userId: id } });
          } else {
            if (!staffPassword) throw new HttpError(400, 'Masukkan kata sandi untuk staf baru.');
            target = (await tx.user.create({ data: { ...data, businessId, password: staffPassword, role: 'STAFF' } })).id;
          }
          break;
        }
        case 'branding.save': {
          const { action: _, ...data } = input;
          await Promise.all([ownAsset(tx, businessId, data.logo), ownAsset(tx, businessId, data.cover)]);
          await tx.business.update({ where: { id: businessId }, data });
          target = businessId;
          break;
        }
        case 'order.status': {
          const order = await tx.order.findFirst({ where: { id: input.id, businessId } });
          if (!order) throw new HttpError(404, 'Pesanan tidak ditemukan.');
          if (awaitingPayment(order)) throw new HttpError(409, 'Tunggu pembayaran sebelum memproses pesanan.');
          if (!allowedStatus(order.status, input.status)) throw new HttpError(409, 'Status pesanan sudah berubah.');
          const update = await tx.order.updateMany({ where: { ...where, status: order.status }, data: { status: input.status } });
          if (!update.count) throw new HttpError(409, 'Status pesanan sudah berubah.');
          await tx.orderEvent.create({ data: { orderId: order.id, status: input.status } });
          break;
        }
      }
    }
    await tx.audit.create({ data: { businessId, actorId: operator.id, action: action === 'order.status' ? 'order.status.' + input.status : action, target: target ?? '' } });
    return { id: target };
  });
}

const orderSummary = {
  id: true, code: true, status: true, tableLabel: true, items: true, total: true, note: true, createdAt: true,
  paymentMethod: true, paymentSimulatedAt: true
} satisfies Prisma.OrderSelect;

export async function dailyOrders(businessId: string, day?: string) {
  const { day: selected, start, end } = jakartaDay(day);
  const orders = await db.order.findMany({
    where: { businessId, createdAt: { gte: start, lt: end } }, orderBy: { createdAt: 'desc' },
    select: orderSummary
  });
  return { day: selected, orders };
}

export async function orderQueue(businessId: string) {
  return db.order.findMany({
    where: {
      businessId, status: { notIn: ['COMPLETED', 'CANCELLED'] },
      OR: [{ paymentMethod: 'CASH' }, { paymentSimulatedAt: { not: null } }]
    }, orderBy: { createdAt: 'asc' },
    select: orderSummary
  });
}

export async function settings(operator: Operator) {
  if (operator.role === 'ADMIN') {
    const [businesses, accounts, audits] = await Promise.all([
      db.business.findMany({ orderBy: { name: 'asc' } }),
      db.user.findMany({ where: { role: { not: 'ADMIN' } },
        select: { id: true, name: true, email: true, role: true, active: true, businessId: true }, orderBy: { name: 'asc' } }),
      db.audit.findMany({ take: 100, orderBy: { createdAt: 'desc' }, include: { actor: { select: { name: true } }, business: { select: { name: true } } } })
    ]);
    return { operator: { name: operator.name, role: operator.role }, businesses, accounts, audits };
  }
  const businessId = operator.businessId!;
  const base = { operator: { name: operator.name, role: operator.role }, business: operator.business };
  const [products, categories] = await Promise.all([
    db.product.findMany({ where: { businessId, archived: false }, orderBy: { name: 'asc' } }),
    db.category.findMany({ where: { businessId }, orderBy: [{ position: 'asc' }, { name: 'asc' }] })
  ]);
  if (operator.role === 'STAFF') return { ...base, products, categories };
  const [promotions, tables, accounts, audits] = await Promise.all([
    db.promotion.findMany({ where: { businessId }, orderBy: { title: 'asc' } }),
    db.diningTable.findMany({ where: { businessId }, orderBy: { label: 'asc' } }),
    db.user.findMany({ where: { businessId, role: 'STAFF' },
      select: { id: true, name: true, email: true, role: true, active: true, businessId: true }, orderBy: { name: 'asc' } }),
    db.audit.findMany({ where: { businessId }, take: 60, orderBy: { createdAt: 'desc' }, include: { actor: { select: { name: true } } } })
  ]);
  return { ...base, products, categories, promotions, tables, accounts, audits };
}

