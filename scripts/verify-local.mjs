import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import sharp from 'sharp';

const origin = process.env.APP_ORIGIN || 'http://localhost:3000';
assert.equal(process.env.DEMO_MODE, 'true', 'The test requires the seeded demo environment.');
assert(['localhost', '127.0.0.1'].includes(new URL(origin).hostname), 'The test requires a loopback origin.');
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const key = randomUUID();
const disposableOrders = new Set();
let disposableBusiness;
let disposableImage;
const errors = [];
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true
});
const guest = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const customer = await guest.newPage();
const staffContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
const staffPage = await staffContext.newPage();
const ownerContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
const ownerPage = await ownerContext.newPage();
const adminContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
const adminPage = await adminContext.newPage();
for (const page of [customer, staffPage, ownerPage, adminPage]) page.on('pageerror', error => errors.push(error.message));

const wait = (page, name, timeout = 18_000) => page.getByRole('heading', { name, exact: true }).waitFor({ timeout });
async function login(page, account, heading) {
  await page.goto(origin + '/masuk');
  await page.getByRole('button', { name: account, exact: true }).click();
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await wait(page, heading);
}
async function post(context, path, data, headers = { origin }) {
  return context.request.post(origin + path, { data, headers });
}

try {
  await mkdir('test-results', { recursive: true });
  assert.equal((await guest.request.get(origin + '/api/health')).status(), 200);
  const senja = await db.business.findUniqueOrThrow({ where: { slug: 'kedai-senja' } });
  const komorebi = await db.business.findUniqueOrThrow({ where: { slug: 'komorebi' } });
  const table = await db.diningTable.findFirstOrThrow({ where: { businessId: senja.id, label: '07' } });
  const product = await db.product.findFirstOrThrow({ where: { businessId: senja.id, name: 'Es Kopi Susu Senja' } });
  const foreign = await db.product.findFirstOrThrow({ where: { businessId: komorebi.id } });

  for (const width of [320, 390, 480, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(origin);
    await wait(page, 'Kedai Senja');
    await page.locator('.menu-hero img.hero-image').evaluate(image => image.decode());
    const dimensions = await page.evaluate(() => ({
      viewport: innerWidth, document: document.documentElement.scrollWidth,
      app: document.querySelector('.phone-shell').getBoundingClientRect().width,
      left: document.querySelector('.phone-shell').getBoundingClientRect().left,
      device: document.querySelector('.phone-device').getBoundingClientRect().width,
      rail: document.querySelector('.demo-rail').getBoundingClientRect().left
    }));
    assert.equal(dimensions.document, dimensions.viewport, 'horizontal overflow at ' + width);
    if (width <= 480) {
      assert.equal(dimensions.app, width);
      assert.equal(dimensions.left, 0);
      assert.equal(dimensions.device, width);
    } else {
      assert.equal(dimensions.app, 408);
      assert(dimensions.device > dimensions.app);
      assert(Math.abs(dimensions.rail - (width - dimensions.left - dimensions.app - 8)) <= 1, 'centered preview stage');
      const screen = page.locator('.phone-shell');
      const nav = page.getByRole('navigation', { name: 'Navigasi pelanggan' });
      const before = await nav.boundingBox();
      await screen.evaluate(element => { element.scrollTop = 300; });
      assert(await screen.evaluate(element => element.scrollTop > 200));
      assert.equal((await nav.boundingBox()).y, before.y, 'navigation stays at the foot of the screen');
      await nav.getByRole('button', { name: 'Menu', exact: true }).click();
      await page.waitForFunction(() => document.querySelector('.phone-shell').scrollTop <= 1);
      const rail = page.getByRole('complementary', { name: 'Skenario demo MENURA' });
      await rail.getByLabel('Kedai & tema').selectOption('komorebi');
      await page.waitForURL('**/demo/menu/komorebi');
      await wait(page, 'Komorebi');
      await page.locator('.template-japanese').waitFor();
      await page.getByRole('button', { name: 'Meja 07' }).waitFor();
      await page.getByRole('button', { name: 'Tambah Iced Uji Matcha' }).click();
      const dialog = page.getByRole('dialog', { name: 'Iced Uji Matcha' });
      await dialog.waitFor();
      const bounds = await dialog.boundingBox();
      assert(Math.abs(bounds.x - dimensions.left) <= 1, 'the product sheet aligns with the device');
      await dialog.getByRole('button', { name: 'Tutup', exact: true }).click();
      await rail.getByRole('button', { name: 'Pengelola', exact: true }).click();
      await rail.getByRole('link', { name: /Staf dapur/ }).click();
      await wait(page, 'Masuk pengelola');
      assert.equal(await page.getByLabel('Email', { exact: true }).inputValue(), 'dapur-komorebi@menura.test');
      await page.goto(origin);
      await wait(page, 'Kedai Senja');
    }
    if (width === 390 || width === 1280) await page.screenshot({ path: 'test-results/menu-' + width + '.png', caret: 'initial' });
    await page.close();
  }

  for (const [slug, name, style] of [
    ['komorebi', 'Komorebi', 'japanese'], ['kantin-ceria', 'Kantin Ceria', 'playful']
  ]) {
    await customer.goto(origin + '/menu/' + slug);
    await wait(customer, name);
    assert.equal(await customer.locator('.template-' + style).count(), 1);
    assert.equal(await customer.evaluate(() => document.documentElement.scrollWidth), 390);
    const icons = await customer.locator('.category-pill img').evaluateAll(images =>
      Promise.all(images.map(async image => { await image.decode(); return image.getAttribute('src'); })));
    assert(icons.every(source => source.includes('/categories/' + style + '/')));
    await customer.screenshot({ path: 'test-results/' + slug + '-390.png' });
  }
  await customer.getByRole('button', { name: 'Skenario demo', exact: true }).click();
  const chooser = customer.getByRole('dialog', { name: 'Pilih skenario demo' });
  await chooser.getByLabel('Kedai & tema').selectOption('komorebi');
  await customer.waitForURL(url => url.pathname === '/menu/komorebi');
  await chooser.waitFor({ state: 'hidden' });
  await wait(customer, 'Komorebi');
  await customer.locator('.template-japanese').waitFor();
  await customer.getByRole('button', { name: 'Skenario demo', exact: true }).click();
  await chooser.getByRole('link', { name: /Lacak pesanan/ }).click();
  await wait(customer, 'Pesanan Anda', 35_000);
  await customer.locator('[aria-current="step"]').getByText('Selesai', { exact: true }).waitFor();

  await Promise.all([login(staffPage, 'Dapur', 'Antrean dapur'), login(ownerPage, 'Pemilik', 'Pesanan masuk'),
    login(adminPage, 'Admin', 'Kelola bisnis')]);
  assert.equal((await guest.request.get(origin + '/api/manage')).status(), 401);
  assert.equal((await post(staffContext, '/api/manage', { action: 'product.availability', id: foreign.id, available: false })).status(), 404);
  assert.equal((await post(staffContext, '/api/manage', { action: 'product.archive', id: product.id })).status(), 403);
  assert.equal((await post(ownerContext, '/api/manage', { action: 'product.availability', id: product.id, available: true }, { origin: 'http://invalid.test' })).status(), 403);
  await ownerPage.getByRole('button', { name: 'Meja & QR', exact: true }).click();
  await wait(ownerPage, 'Meja & QR');
  await ownerPage.getByRole('button', { name: 'Lihat QR' }).first().click();
  const qr = await ownerContext.request.get(origin + '/api/manage/qr/' + table.id + '?download=1');
  assert.equal(qr.status(), 200);
  assert.match(await qr.text(), /data:image\/png;base64/);
  assert.match(qr.headers()['content-disposition'], /attachment/);
  assert.match((await guest.request.get(origin + '/q/' + table.token, { maxRedirects: 0 })).headers().location, /\/menu\/kedai-senja\?meja=/);
  await ownerPage.getByRole('button', { name: 'Tutup', exact: true }).click();

  const request = {
    slug: senja.slug, tableToken: table.token, requestKey: key, note: 'Local verification',
    items: [{ productId: product.id, quantity: 1, variantId: 'regular', toppingIds: ['shot'], unitPrice: 1 }]
  };
  assert.equal((await post(guest, '/api/order', { ...request, slug: komorebi.slug })).status(), 403);
  assert.equal((await post(guest, '/api/order', { ...request, items: [{ ...request.items[0], productId: foreign.id }] })).status(), 409);
  const attempts = await Promise.all([post(guest, '/api/order', request), post(guest, '/api/order', request)]);
  assert.deepEqual(attempts.map(response => response.status()), [201, 201]);
  const receipts = await Promise.all(attempts.map(response => response.json()));
  assert.equal(receipts[0].tracking, receipts[1].tracking);
  const persisted = await db.order.findUniqueOrThrow({ where: { tracking: receipts[0].tracking } });
  disposableOrders.add(persisted.id);
  assert.equal(persisted.total, product.price + 6000);
  assert.equal((await post(staffContext, '/api/manage', { action: 'order.status', id: persisted.id, status: 'CANCELLED' })).status(), 200);
  assert.equal((await db.order.findUnique({ where: { id: persisted.id } })).status, 'CANCELLED');

  await customer.goto(origin + '/menu/' + senja.slug + '?meja=' + table.token);
  await customer.getByRole('button', { name: 'Meja 07' }).waitFor();
  await customer.getByRole('button', { name: 'Kopi', exact: true }).click();
  const search = customer.getByRole('searchbox').or(customer.getByRole('textbox', { name: 'Cari di menu' }));
  await search.fill('es kopi');
  await wait(customer, 'Hasil pencarian');
  await customer.getByRole('button', { name: 'Tambah Es Kopi Susu Senja' }).click();
  await customer.getByText('Besar', { exact: true }).click();
  await customer.getByText('Susu oat', { exact: true }).click();
  await customer.getByLabel('Catatan untuk menu ini').fill('Uji lokal, es sedikit');
  await customer.getByRole('button', { name: /Tambah · Rp42/ }).click();
  await customer.getByRole('button', { name: /Keranjang/ }).click();
  await customer.getByRole('button', { name: 'Tinjau pesanan' }).click();
  await customer.getByRole('button', { name: 'Kirim pesanan' }).click();
  await wait(customer, 'Pesanan Anda');
  const tracking = new URL(customer.url()).pathname.split('/').at(-1);
  const actual = await db.order.findUniqueOrThrow({ where: { tracking } });
  disposableOrders.add(actual.id);
  assert.equal(actual.total, 42000);
  assert.equal(actual.tableId, table.id);
  const card = staffPage.locator('.order-panel').filter({ hasText: '#' + actual.code });
  await card.waitFor({ timeout: 18_000 });
  await staffPage.screenshot({ path: 'test-results/dapur-390.png' });
  for (const label of ['Terima pesanan', 'Mulai siapkan', 'Tandai siap', 'Tandai disajikan', 'Selesaikan pesanan']) {
    await card.getByRole('button', { name: label, exact: true }).click();
  }
  await customer.locator('[aria-current="step"]').getByText('Selesai', { exact: true }).waitFor({ timeout: 18_000 });
  await customer.screenshot({ path: 'test-results/pesanan-390.png' });
  assert.equal((await db.order.findUnique({ where: { id: actual.id } })).status, 'COMPLETED');

  await ownerPage.getByRole('button', { name: 'Pesanan', exact: true }).click();
  await ownerPage.getByRole('button', { name: 'Riwayat & laporan' }).click();
  await ownerPage.getByText('Penjualan selesai', { exact: true }).waitFor();
  const report = await (await ownerContext.request.get(origin + '/api/manage/history')).json();
  assert(report.sales.total >= actual.total);
  assert(report.orders.some(order => order.id === actual.id));
  const csv = await ownerContext.request.get(origin + '/api/manage/history?format=csv');
  assert.match(await csv.text(), /Total penjualan/);

  const paymentMethods = [['QRIS', 'QRIS'], ['VIRTUAL_ACCOUNT', 'Virtual Account'], ['EWALLET', 'E-wallet']];
  for (const [method, label] of paymentMethods) {
    await customer.goto(origin + '/demo/menu/kedai-senja');
    await customer.getByRole('button', { name: 'Tambah Es Kopi Susu Senja', exact: true }).click();
    await customer.getByRole('button', { name: /Tambah · Rp28/ }).click();
    await customer.getByRole('button', { name: /Keranjang/ }).click();
    await customer.getByRole('button', { name: 'Tinjau pesanan' }).click();
    await customer.getByRole('radio', { name: new RegExp(label) }).check();
    await customer.getByRole('button', { name: 'Lanjut ke pembayaran' }).click();
    await wait(customer, label);
    const demoTracking = new URL(customer.url()).pathname.split('/').at(-1);
    const pending = await db.order.findUniqueOrThrow({ where: { tracking: demoTracking } });
    disposableOrders.add(pending.id);
    assert.equal(pending.paymentMethod, method);
    assert.equal(pending.paymentSimulatedAt, null);
    assert.equal((await post(staffContext, '/api/manage', { action: 'order.status', id: pending.id, status: 'ACCEPTED' })).status(), 409);
    const waitingCard = staffPage.locator('.order-panel').filter({ hasText: '#' + pending.code });
    assert.equal(await waitingCard.count(), 0);
    if (method === 'QRIS') {
      const qrImage = customer.getByRole('img', { name: 'Kode contoh QRIS MENURA' });
      await qrImage.evaluate(image => image.decode());
      assert.match(await qrImage.getAttribute('src'), /^data:image\/png;base64/);
      await customer.screenshot({ path: 'test-results/pembayaran-qris-390.png' });
    }
    if (method === 'VIRTUAL_ACCOUNT') await customer.getByText('DEMO-' + pending.code, { exact: true }).waitFor();
    if (method === 'EWALLET') await customer.getByText('Referensi #' + pending.code, { exact: true }).waitFor();
    const paymentPath = '/api/track/' + demoTracking + '/payment';
    await customer.getByRole('button', { name: 'Simulasikan pembayaran' }).click();
    await customer.getByText(/Simulasi pembayaran berhasil/).waitFor();
    const paid = await db.order.findUniqueOrThrow({ where: { id: pending.id } });
    assert(paid.paymentSimulatedAt instanceof Date);
    const retry = await guest.request.post(origin + paymentPath, { headers: { origin } });
    assert.equal(retry.status(), 200);
    assert.equal((await retry.json()).paymentSimulatedAt, paid.paymentSimulatedAt.toISOString());
    assert.equal(await db.audit.count({ where: { action: 'order.payment.simulated', target: pending.id } }), 1);
    await waitingCard.getByText(label + ' · Simulasi lunas', { exact: true }).waitFor({ timeout: 18_000 });
    if (method === 'QRIS') {
      await customer.reload();
      await customer.getByText(/Simulasi pembayaran berhasil/).waitFor();
    }
  }

  await adminPage.getByRole('button', { name: 'Aktivitas', exact: true }).click();
  await wait(adminPage, 'Log aktivitas');
  assert.equal((await adminContext.request.get(origin + '/api/manage/history')).status(), 403);

  const tenantSlug = 'verification-' + key.slice(0, 8);
  const ownerEmail = tenantSlug + '@menura.test';
  const ownerPassword = 'Verification!' + key.slice(0, 12);
  const flags = { slug: tenantSlug, name: 'Verification Cafe', active: true, template: 'JAPANESE',
    plan: 'BASIC', ordering: true, whatsapp: true, reports: true };
  const created = await post(adminContext, '/api/manage', {
    action: 'business.save', ...flags, ownerName: 'Verification Owner', ownerEmail, ownerPassword
  });
  assert.equal(created.status(), 200);
  disposableBusiness = (await created.json()).id;
  const testOwner = await browser.newContext();
  assert.equal((await post(testOwner, '/api/session', { email: ownerEmail, password: ownerPassword })).status(), 200);
  assert.equal((await testOwner.request.get(origin + '/api/manage/history')).status(), 403);
  assert.equal((await testOwner.request.get(origin + '/api/manage/live')).status(), 403);

  const tableResponse = await post(testOwner, '/api/manage', { action: 'table.save', label: '01', active: true });
  assert.equal(tableResponse.status(), 200);
  const newTable = await db.diningTable.findUniqueOrThrow({ where: { id: (await tableResponse.json()).id } });
  assert.equal((await post(guest, '/api/order', { ...request, slug: tenantSlug, tableToken: newTable.token, requestKey: randomUUID() })).status(), 403);

  const image = await testOwner.request.post(origin + '/api/manage/upload', {
    headers: { origin },
    multipart: { image: { name: 'kopi.avif', mimeType: 'image/avif', buffer: await sharp('public/assets/food/kopi.webp').avif().toBuffer() } }
  });
  assert.equal(image.status(), 201);
  disposableImage = (await image.json()).url;
  assert.equal((await guest.request.get(origin + disposableImage)).status(), 404);
  const category = await post(testOwner, '/api/manage', { action: 'category.save', name: 'Kopi', icon: 'coffee', position: 0 });
  assert.equal(category.status(), 200);
  const categoryId = (await category.json()).id;
  const sampleProduct = await post(testOwner, '/api/manage', {
    action: 'product.save', name: 'Es Kopi Verifikasi', description: 'Kopi susu dingin.', categoryId,
    image: disposableImage, price: 23000, featured: true, available: true, variants: [], toppings: []
  });
  assert.equal(sampleProduct.status(), 200);
  assert.equal((await guest.request.get(origin + disposableImage)).status(), 200);
  assert.equal((await post(testOwner, '/api/manage', {
    action: 'promotion.save', title: 'Teman Pagi', description: 'Kopi susu dingin.', image: disposableImage, active: true
  })).status(), 200);
  assert.equal((await post(testOwner, '/api/manage', {
    action: 'staff.save', name: 'Dapur Verifikasi', email: 'dapur-' + ownerEmail, password: ownerPassword, active: true
  })).status(), 200);
  assert.equal((await post(testOwner, '/api/manage', {
    action: 'branding.save', name: flags.name, tagline: 'Kopi hangat setiap pagi', location: 'Jakarta',
    hours: '08.00–20.00 WIB', cover: disposableImage, logo: '/assets/brand/komorebi.svg',
    accent: '#405540', template: 'PLAYFUL', phone: '6281234567890'
  })).status(), 200);
  assert.equal((await post(adminContext, '/api/manage', {
    action: 'business.save', id: disposableBusiness, ...flags, plan: 'PRO', template: 'PLAYFUL'
  })).status(), 200);
  await customer.goto(origin + '/menu/' + tenantSlug + '?meja=' + newTable.token);
  await wait(customer, flags.name);
  await customer.getByRole('button', { name: 'Tambah Es Kopi Verifikasi' }).click();
  await customer.getByRole('button', { name: /Tambah · Rp23/ }).click();
  await customer.getByRole('button', { name: /Keranjang/ }).click();
  assert.match(await customer.getByRole('link', { name: 'Pesan lewat WhatsApp' }).getAttribute('href'), /^https:\/\/wa\.me\/6281234567890\?text=/);
  assert.equal((await post(guest, '/api/order', {
    ...request, slug: tenantSlug, tableToken: newTable.token, requestKey: randomUUID(), paymentMethod: 'QRIS',
    items: [{ productId: (await sampleProduct.json()).id, quantity: 1, variantId: null, toppingIds: [] }]
  })).status(), 403);
  assert.equal((await post(testOwner, '/api/manage', { action: 'table.rotate', id: newTable.id })).status(), 200);
  assert.equal((await guest.request.get(origin + '/q/' + newTable.token)).status(), 404);
  assert.equal((await post(guest, '/api/order', { ...request, slug: tenantSlug, tableToken: newTable.token, requestKey: randomUUID() })).status(), 403);
  const testAccount = await db.user.findUniqueOrThrow({ where: { email: ownerEmail } });
  assert.equal((await post(adminContext, '/api/manage', { action: 'account.active', id: testAccount.id, active: false })).status(), 200);
  assert.equal((await testOwner.request.get(origin + '/api/manage')).status(), 401);
  assert.equal((await post(adminContext, '/api/manage', {
    action: 'business.save', id: disposableBusiness, ...flags, active: false
  })).status(), 200);
  assert.equal((await guest.request.get(origin + '/menu/' + tenantSlug)).status(), 404);
  assert.equal((await guest.request.get(origin + disposableImage)).status(), 404);
  if (process.env.VERIFY_PWA === 'true') {
    await customer.goto(origin);
    await customer.waitForFunction(() => Boolean(navigator.serviceWorker?.controller), null, { timeout: 15_000 });
    await guest.setOffline(true);
    await customer.goto(origin + '/menu/komorebi?offline=1');
    await wait(customer, 'Koneksi terputus');
    await guest.setOffline(false);
  }
  assert.deepEqual(errors, []);
  console.log('Passed: QRIS, Virtual Account and e-wallet simulation, payment-to-kitchen gating, cash checkout, preview, scenarios, tenant isolation, live tracking, reporting, uploads, and account activation.');
} finally {
  await browser.close();
  if (disposableOrders.size) {
    const ids = [...disposableOrders];
    await db.$transaction([
      db.audit.deleteMany({ where: { target: { in: ids }, action: { startsWith: 'order.' } } }),
      db.orderEvent.deleteMany({ where: { orderId: { in: ids } } }),
      db.order.deleteMany({ where: { id: { in: ids } } })
    ]);
  }
  if (disposableBusiness) {
    const businessId = disposableBusiness;
    await db.$transaction([
      db.audit.deleteMany({ where: { businessId } }),
      db.session.deleteMany({ where: { user: { businessId } } }),
      db.user.deleteMany({ where: { businessId } }),
      db.promotion.deleteMany({ where: { businessId } }),
      db.product.deleteMany({ where: { businessId } }),
      db.category.deleteMany({ where: { businessId } }),
      db.diningTable.deleteMany({ where: { businessId } }),
      db.media.deleteMany({ where: { businessId } }),
      db.business.delete({ where: { id: businessId } })
    ]);
  }
  if (disposableImage) await unlink(resolve(process.env.UPLOAD_DIR || '.menura/uploads', disposableImage.slice(7) + '.webp'));
  await db.$disconnect();
}

