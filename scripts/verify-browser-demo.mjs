import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = process.env.APP_ORIGIN || 'http://localhost:3000';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  let backendRequests = 0;
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/api/')) backendRequests++;
  });
  assert.deepEqual(await (await page.request.get(origin + '/api/health')).json(), { status: 'ok', mode: 'browser-demo' });
  assert.equal((await page.goto(origin)).status(), 200);
  await page.getByRole('heading', { name: 'Kedai Senja', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Skenario demo' }).click();
  await page.getByRole('dialog', { name: 'Pilih skenario demo' }).getByLabel('Kedai & tema').selectOption('komorebi');
  await page.getByRole('heading', { name: 'Komorebi', exact: true }).waitFor();
  await page.locator('.template-japanese').waitFor();
  await page.getByRole('button', { name: 'Tambah Iced Uji Matcha' }).click();
  await page.getByRole('button', { name: /Tambah · Rp38/ }).click();
  await page.getByRole('button', { name: /Keranjang/ }).click();
  await page.getByRole('button', { name: 'Tinjau pesanan' }).click();
  await page.getByRole('radio', { name: /QRIS/ }).check();
  await page.getByRole('button', { name: 'Lanjut ke pembayaran' }).click();
  await page.getByRole('img', { name: 'Kode contoh QRIS MENURA' }).waitFor();
  await page.getByRole('button', { name: 'Simulasikan pembayaran' }).click();
  await page.getByText(/Simulasi pembayaran berhasil/).waitFor();
  await page.getByRole('button', { name: 'Simulasikan status berikutnya' }).click();
  await page.locator('[aria-current="step"]').getByText('Diterima', { exact: true }).waitFor();
  await page.reload();
  await page.getByText(/Simulasi pembayaran berhasil/).waitFor();
  await page.locator('[aria-current="step"]').getByText('Diterima', { exact: true }).waitFor();
  await page.goto(origin + '/menu/kantin-ceria');
  await page.locator('.template-playful').waitFor();
  assert.equal(await page.getByRole('button', { name: /Tambah Leci Pop/ }).count(), 0);
  assert.equal(backendRequests, 0);
  assert.deepEqual(errors, []);
  console.log('Passed: browser-only catalog, theme switching, QRIS, checkout, and persistent simulated tracking without backend requests.');
} finally { await browser.close(); }
