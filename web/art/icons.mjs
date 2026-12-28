// Turns the icon into the sizes browsers and phones ask for, and takes the picture used for link previews.
//   npm run icons        (the site must be running on port 3000)
import fs from 'node:fs';
import path from 'node:path';

import { chromium } from '@playwright/test';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '..');
const icon = fs.readFileSync(path.join(root, 'app/icon.svg'));
const at = (size) => sharp(icon, { density: 1200 }).resize(size, size).png();
for (const size of [192, 512]) await at(size).toFile(path.join(root, `public/icon-${size}.png`));
await at(180).flatten({ background: '#1c62f2' }).toFile(path.join(root, 'app/apple-icon.png'));
// An .ico file is a short header followed by ordinary PNGs.
const pngs = await Promise.all([16, 32, 48].map((size) => at(size).toBuffer()));
const head = Buffer.alloc(6 + 16 * pngs.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(pngs.length, 4);
let offset = head.length;
pngs.forEach((png, i) => {
  const size = [16, 32, 48][i];
  head.set([size, size, 0, 0, 1, 0, 32, 0], 6 + 16 * i);
  head.writeUInt32LE(png.length, 14 + 16 * i);
  head.writeUInt32LE(offset, 18 + 16 * i);
  offset += png.length;
});
fs.writeFileSync(path.join(root, 'app/favicon.ico'), Buffer.concat([head, ...pngs]));

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto('http://localhost:3000/');
await page.addStyleTag({ content: '.top nav { visibility: hidden } .ask { display: none } .pitch-front { min-height: 0 !important; height: 630px } .pitch-words p { font-size: 25px !important; max-width: 20em !important }' });
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(root, 'app/opengraph-image.png') });
await browser.close();
