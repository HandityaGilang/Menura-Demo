import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
const source = process.argv[2];
const root = 'public/assets';
await mkdir(root + '/food', { recursive: true });
await mkdir(root + '/pwa', { recursive: true });
const names = ['cover', 'kopi', 'ayam', 'matcha', 'toast', 'lychee'];
for (const [index, name] of names.entries()) {
  await sharp(source).extract({
    left: index % 3 * 512 + 3, top: Math.floor(index / 3) * 512 + 3,
    width: 506, height: 506
  }).webp({ quality: 86 }).toFile(root + '/food/' + name + '.webp');
}
await sharp(root + '/food/kopi.webp').extract({ left: 0, top: 100, width: 506, height: 300 })
  .webp({ quality: 84 }).toFile(root + '/food/promo.webp');
await import('./prepare-brand.mjs');

