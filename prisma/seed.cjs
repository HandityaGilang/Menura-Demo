const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { randomBytes, scryptSync } = require('node:crypto');
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

function password(value) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(value, salt, 64).toString('hex');
}

const photo = key => '/assets/food/' + key + '.webp';
const pick = (id, label, price = 0) => ({ id, label, price });
const sizes = [pick('regular', 'Reguler'), pick('large', 'Besar', 6000)];

const businesses = [
  {
    slug: 'kedai-senja', name: 'Kedai Senja', tagline: 'Kopi yang akrab, masakan yang bikin pulang.',
    location: 'Cipete, Jakarta Selatan', hours: 'Setiap hari, 08.00–22.00 WIB',
    logo: '/assets/brand/senja.svg', template: 'EDITORIAL', accent: '#aa402c',
    menu: [
      ['Kopi', 'coffee', 'Es Kopi Susu Senja', 'Espreso, susu segar, dan gula aren asli.', 'kopi', 28000, sizes, [pick('shot', 'Ekstra espreso', 6000), pick('oat', 'Susu oat', 8000)]],
      ['Makanan', 'meal', 'Nasi Ayam Sambal Matah', 'Ayam panggang, telur, dan sambal matah segar.', 'ayam', 45000, [pick('normal', 'Pedas normal'), pick('extra', 'Ekstra pedas')], [pick('egg', 'Telur tambahan', 7000)]],
      ['Non-kopi', 'drink', 'Es Matcha Latte', 'Matcha Jepang yang lembut dengan susu segar.', 'matcha', 34000, sizes, [pick('oat', 'Susu oat', 8000)]],
      ['Camilan', 'snack', 'Roti Panggang Srikaya', 'Brioche panggang dengan selai srikaya dan mentega.', 'toast', 26000],
      ['Non-kopi', 'drink', 'Es Leci Soda', 'Leci utuh, jeruk nipis, dan soda dingin.', 'lychee', 29000]
    ],
    promo: ['Teman Sore', 'Waktu terbaik untuk menyeruput Es Kopi Susu Senja.']
  },
  {
    slug: 'komorebi', name: 'Komorebi', tagline: 'Teh, nasi hangat, dan jeda sejenak.',
    location: 'Dago, Bandung', hours: 'Selasa–Minggu, 10.00–20.00 WIB',
    logo: '/assets/brand/komorebi.svg', template: 'JAPANESE', accent: '#405540', cover: photo('matcha'),
    menu: [
      ['Teh Jepang', 'drink', 'Iced Uji Matcha', 'Matcha Uji, susu segar, dan es batu.', 'matcha', 38000, sizes],
      ['Hidangan nasi', 'meal', 'Nasi Ayam Panggang', 'Ayam dengan nasi, telur, dan sambal.', 'ayam', 49000],
      ['Roti', 'snack', 'Shokupan Srikaya', 'Roti susu panggang dengan srikaya.', 'toast', 28000]
    ],
    promo: ['Waktu minum teh', 'Temukan kelembutan matcha Uji.']
  },
  {
    slug: 'kantin-ceria', name: 'Kantin Ceria', tagline: 'Makan enak, minum segar, hati ceria!',
    location: 'Kotabaru, Yogyakarta', hours: 'Senin–Sabtu, 11.00–21.00 WIB',
    logo: '/assets/brand/ceria.svg', template: 'PLAYFUL', accent: '#762c67', cover: photo('lychee'),
    menu: [
      ['Minuman', 'drink', 'Leci Pop!', 'Soda leci dan jeruk nipis yang menyegarkan.', 'lychee', 22000, sizes],
      ['Makanan', 'meal', 'Ayam Matah Komplet', 'Nasi hangat, ayam berbumbu, dan sambal matah.', 'ayam', 32000],
      ['Camilan', 'snack', 'Roti Srikaya Lumer', 'Roti tebal, selai srikaya, dan mentega.', 'toast', 18000]
    ],
    promo: ['Segarnya Leci Pop!', 'Soda dingin dengan buah leci utuh.']
  }
];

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

