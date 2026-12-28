// Makes every picture of the pitch: npm run art
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

import { chromium } from '@playwright/test';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'public/pitch');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.woff2': 'font/woff2' };
const server = http
  .createServer((ask, reply) => {
    const file = path.join(root, decodeURIComponent(ask.url.split('?')[0]));
    fs.readFile(file, (missing, data) => {
      reply.writeHead(missing ? 404 : 200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
      reply.end(data);
    });
  })
  .listen(0);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage();
page.on('pageerror', (error) => console.error(error.message));
await page.goto(`http://localhost:${server.address().port}/art/index.html`);

const only = process.argv[2];
async function make(name, draw, options, quality = 82) {
  if (only && !name.includes(only)) return;
  const url = await page.evaluate(async ([how, what]) => (await import('/art/scene.js'))[how](what), [draw, options]);
  const file = path.join(out, `${name}.webp`);
  await sharp(Buffer.from(url.split(',')[1], 'base64')).webp({ quality, alphaQuality: 88, effort: 6 }).toFile(file);
  console.log(name, `${Math.round(fs.statSync(file).size / 1024)} KB`);
}

fs.mkdirSync(out, { recursive: true });
console.log(await page.evaluate(async () => (await import('/art/scene.js')).places()));
const words = { quality: 'QUALITY', price: 'PRICE', size: 'SIZE', colour: 'COLOUR', delivery: 'DELIVERY', works: 'PERFORMANCE' };
for (const [i, [topic, word]] of Object.entries(words).entries()) for (const state of ['in', 'close', 'out']) await make(`${topic}-${state}`, 'piece', { word, state, seed: 11 + i * 7 });
await make('bail-on', 'bailPiece', { state: 'on' });
await make('bail-up', 'bailPiece', { state: 'up' });
await make('ball', 'ballPiece', {});
await make('ground', 'ground', {}, 74);
await browser.close();
server.close();
