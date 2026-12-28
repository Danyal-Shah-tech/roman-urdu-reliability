// Copies the screenshot reader out of node_modules, so the site serves it itself. Runs before dev and build.
import { copyFile, mkdir } from 'node:fs/promises';

const from = new URL('../node_modules/', import.meta.url);
const to = new URL('../public/reader/', import.meta.url);
await mkdir(to, { recursive: true });
const files = [
  'tesseract.js/dist/worker.min.js',
  'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js',
  '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
];
await Promise.all(files.map((file) => copyFile(new URL(file, from), new URL(file.split('/').at(-1)!, to))));
