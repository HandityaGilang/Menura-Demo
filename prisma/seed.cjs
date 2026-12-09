const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { randomBytes, scryptSync } = require('node:crypto');
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

function password(value) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(value, salt, 64).toString('hex');
}

const photo = key => '/assets/food/' + key + '.webp';
const businesses = require('./demo-data.json');

async function user(email, name, role, businessId, secret) {
  await db.user.upsert({
    where: { email }, update: {},
    create: { email, name, role, businessId, password: password(secret) }
  });
}

async function main() {
  const demo = process.env.DEMO_MODE === 'true';
  if (!demo) {
    const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 14) {
      throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 14 characters.');
    }
    await user(ADMIN_EMAIL.toLowerCase(), 'Platform Administrator', 'ADMIN', null, ADMIN_PASSWORD);
    return;
  }
  for (const source of businesses) {
    const { menu, promo, ...details } = source;
    let business = await db.business.findUnique({ where: { slug: details.slug } });
    if (!business) {
      business = await db.business.create({
        data: {
          ...details, plan: 'PRO', ordering: true, reports: true,
          categories: { create: [...new Map(menu.map(row => [row[0], row[1]])).entries()]
            .map(([name, icon], position) => ({ name, icon, position })) },
          tables: { create: ['07', '08', '09'].map(label => ({ label, token: randomBytes(24).toString('base64url') })) },
          promotions: { create: { title: promo[0], description: promo[1], image: photo(source.slug === 'kedai-senja' ? 'promo' : menu[0][4]) } }
        }, include: { categories: true }
      });
      await db.product.createMany({ data: menu.map(([category, , name, description, image, price, variants = [], toppings = []], index) => ({
        businessId: business.id, categoryId: business.categories.find(entry => entry.name === category).id,
        name, description, image: photo(image), price, variants, toppings, featured: index < 2
      })) });
    }
    await user((source.slug === 'kedai-senja' ? 'owner' : source.slug) + '@menura.test', 'Pemilik ' + source.name, 'OWNER', business.id, 'MenuraDemo!27');
    await user((source.slug === 'kedai-senja' ? 'dapur' : 'dapur-' + source.slug) + '@menura.test', 'Dapur ' + source.name, 'STAFF', business.id, 'MenuraDemo!27');
    const code = 'DEMO-' + source.slug.toUpperCase();
    if (!await db.order.findUnique({ where: { code } })) {
      const table = await db.diningTable.findFirst({ where: { businessId: business.id, label: '08' } });
      const product = await db.product.findFirst({ where: { businessId: business.id, name: menu[0][2], archived: false } });
      if (table && product) {
        const createdAt = new Date(Date.now() - 24 * 60_000);
        const completedAt = new Date(createdAt.getTime() + 18 * 60_000);
        await db.order.create({ data: {
          businessId: business.id, tableId: table.id, tableLabel: table.label, code,
          tracking: randomBytes(24).toString('base64url'), requestKey: 'demo-history', status: 'COMPLETED',
          items: [{ productId: product.id, name: product.name, quantity: 2, variant: product.variants[0] ?? null,
            toppings: [], note: '', unitPrice: product.price }],
          total: 2 * product.price, createdAt, updatedAt: completedAt,
          events: { create: [
            { status: 'PENDING', createdAt },
            { status: 'ACCEPTED', createdAt: new Date(createdAt.getTime() + 60_000) },
            { status: 'PREPARING', createdAt: new Date(createdAt.getTime() + 2 * 60_000) },
            { status: 'READY', createdAt: new Date(createdAt.getTime() + 7 * 60_000) },
            { status: 'SERVED', createdAt: new Date(createdAt.getTime() + 8 * 60_000) },
            { status: 'COMPLETED', createdAt: completedAt }
          ] }
        } });
      }
    }
  }
  await user('admin@menura.test', 'Admin MENURA', 'ADMIN', null, 'MenuraDemo!27');
}

main().finally(() => db.$disconnect()).catch(error => { console.error(error); process.exitCode = 1; });

