import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const root = 'public/assets';
const sets = {
  editorial: {
    grid: ['#f6e6d3', '#965235', '<path d="M9 13h18v6a9 9 0 0 1-18 0zm-2 0h22M13 25h10M18 8v2m-6-1 1 2m11-2-1 2"/>'],
    coffee: ['#f2dfce', '#754a37', '<path d="M8 14h16v6a5 5 0 0 1-5 5h-6a5 5 0 0 1-5-5zm16 2h2a2 2 0 0 1 0 4h-2M6 28h22M13 11c3-2-1-3 1-5m5 5c3-2-1-3 1-5"/>'],
    meal: ['#f4e6d2', '#98603a', '<circle cx="18" cy="18" r="9"/><circle cx="18" cy="18" r="5"/><path d="M6 9v7m2-7v7m-1 0v12m23-19c-2 2-2 5-2 9h2v10"/>'],
    drink: ['#e9ebdc', '#597057', '<path d="M10 14h17l-3 14H13zm9 0 3-8h6m-15 13h10"/><path d="m16 21 2 2m3-2 1 1"/>'],
    snack: ['#f4e3cb', '#98623a', '<path d="M8 23c-3-4 3-11 7-12 2-2 4-2 6 0 4 1 10 8 7 12-3 2-4-1-7-1h-6c-3 0-4 3-7 1zm7-12 1 10m5-10-1 10m-9-7 1 7m13-7-1 7"/>']
  },
  japanese: {
    grid: ['#e4e8d8', '#364d3c', '<rect x="8" y="8" width="20" height="20" rx="2"/><path d="M18 8v20M8 18h20m-16-6h2m8 0h2m-12 10h2m8 0h2"/>'],
    coffee: ['#e7dfd0', '#544a3d', '<path d="M9 15h16v4a8 8 0 0 1-16 0zm16 1h2a3 3 0 1 1 0 6h-2M8 28h20M17 6c-5 4 3 4 0 7"/>'],
    meal: ['#e7ebda', '#465b47', '<path d="M8 18h20a9 9 0 0 1-9 9h-2a9 9 0 0 1-9-9zm5 11h10m-10-14L27 7m-10 8 12-4"/>'],
    drink: ['#dfe9d9', '#3e6046', '<path d="M8 16h20v3a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8zm7 13h6m-9-10h12m-8-6c0-4 4-6 8-6-1 4-4 6-8 6z"/>'],
    snack: ['#eeeadb', '#4c5343', '<path d="M10 15a4 4 0 0 1 2-6h12a4 4 0 0 1 2 6v10a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2z"/><path d="M14 14h8v9h-8z"/>']
  },
  playful: {
    grid: ['#ffcf5a', '#54294f', '<path fill="#fff6d6" d="M18 5 21.5 13 30 14l-6.3 6 1.6 8.5-7.3-4.2-7.3 4.2 1.6-8.5L6 14l8.5-1z"/><path d="M15 17h0m6 0h0m-6 4c1 1.2 5 1.2 6 0"/>'],
    coffee: ['#f9b99f', '#572d4f', '<path fill="#fff5da" d="M8 13h16v7a7 7 0 0 1-7 7h-2a7 7 0 0 1-7-7zm16 3h2a3 3 0 0 1 0 6h-2"/><path d="M7 29h21M13 9l2-3m5 3 2-3m-9 13h0m6 0h0m-5 3c1 1 3 1 4 0"/>'],
    meal: ['#ffdc6c', '#5d3054', '<path fill="#fff2cf" d="M7 18h22v2a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8zM9 18l2-3 4-2 4 1 3-3 5 7"/><path d="m10 10 2-3m7 3 3-4m-6 16h0m5 0h0"/>'],
    drink: ['#cce7a6', '#3b4e3f', '<path fill="#fff8dc" d="M10 13h16l-2 15H12zm8 0 3-7h5"/><path d="M13 19h10m-7 4h0m5 0h0m-5 2c1 1 3 1 4 0m-13-15 1-2m22 9 2-1"/>'],
    snack: ['#f2bcd7', '#602a52', '<path fill="#ffefae" d="M9 25V15c0-5 4-7 9-7s9 2 9 7v10a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2z"/><path d="M13 14c1-2 3-2 5-2m-4 8h0m8 0h0m-7 3c1 1 5 1 6 0M5 17l-2-1m28 5 2 1"/>']
  }
};

for (const [theme, icons] of Object.entries(sets)) {
  const directory = root + '/icons/categories/' + theme;
  await mkdir(directory, { recursive: true });
  for (const [icon, [background, ink, artwork]] of Object.entries(icons)) {
    const radius = theme === 'playful' ? 13 : theme === 'japanese' ? 5 : 10;
    const stroke = theme === 'playful' ? 1.85 : theme === 'japanese' ? 1.4 : 1.6;
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36">' +
      '<rect width="36" height="36" rx="' + radius + '" fill="' + background + '"/>' +
      '<g fill="none" stroke="' + ink + '" stroke-width="' + stroke +
      '" stroke-linecap="round" stroke-linejoin="round">' + artwork + '</g></svg>';
    await writeFile(directory + '/' + icon + '.svg', svg + '\n');
  }
}

for (const size of [192, 512]) {
  const mark = await sharp(root + '/brand/mark.svg').resize(Math.round(size * 0.76)).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background: '#254638' } })
    .composite([{ input: mark, gravity: 'centre' }]).png().toFile(root + '/pwa/icon-' + size + '.png');
}
await sharp(root + '/pwa/splash.svg', { density: 144 }).png().toFile(root + '/pwa/splash.png');
