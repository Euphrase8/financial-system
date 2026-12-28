// Writes every file of the logo from one drawing: `npm run icons`. The app itself draws it in BrandMark.tsx.
import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

// One green and one gray that stand on white and on black, because a file does not know what it lies on.
const drawing =
  '<g fill="none" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"><path d="M136 376h240" stroke="#8b93a3"/><path d="M136 296l80-72 56 48 104-128M304 136h80v80" stroke="#16a34a"/></g>';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="108 104 304 304">${drawing}</svg>`;
// An iPhone paints whatever is see-through black, so its icon alone stands on white.
const onWhite = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 16 480 480"><rect width="512" height="512" fill="#fff"/>${drawing}</svg>`;
const root = new URL('../../', import.meta.url);
const files = [
  ['frontend/public/icon-192.png', 192, svg],
  ['frontend/public/icon-512.png', 512, svg],
  ['frontend/public/apple-touch-icon.png', 180, onWhite],
  ['backend/internal/platform/mail/mark.png', 96, svg],
];

for (const path of ['frontend/public/icon.svg', 'docs/logo.svg']) await writeFile(new URL(path, root), `${svg}\n`);
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage();
for (const [path, size, picture] of files) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${picture}`);
  await writeFile(new URL(path, root), await page.screenshot({ omitBackground: true }));
}
await browser.close();
