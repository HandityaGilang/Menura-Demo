import { db } from './db';
import { demoPaymentsEnabled } from './payments';
import type { MenuData, Option } from './shared';

export async function getMenu(slug: string, token?: string, demo = false): Promise<MenuData | null> {
  const found = await db.business.findFirst({
    where: { slug, active: true },
    include: {
      categories: { orderBy: [{ position: 'asc' }, { name: 'asc' }] },
      products: { where: { archived: false }, orderBy: [{ featured: 'desc' }, { name: 'asc' }] },
      promotions: { where: { active: true }, orderBy: { title: 'asc' } },
      tables: token || demo ? {
        where: { active: true, ...(token ? { token } : { label: '07' }) },
        select: { label: true, token: true }, take: 1
      } : false
    }
  });
  if (!found) return null;
  const { categories, products, promotions, tables, ...record } = found;
  return {
    business: { ...record, ordering: record.plan === 'PRO' && record.ordering, reports: false,
      phone: record.plan === 'PRO' && record.whatsapp ? record.phone : '' },
    categories, products: products.map(product => ({ ...product, variants: product.variants as Option[], toppings: product.toppings as Option[] })),
    promotions, table: tables?.[0] ?? null, demoPayments: demoPaymentsEnabled(record.slug)
  };
}

