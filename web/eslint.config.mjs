import next from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

const config = [
  { ignores: ['.next/**', 'next-env.d.ts', 'test-results/**', 'playwright-report/**', 'public/reader/**'] },
  ...next,
  ...typescript,
  // The machine's pictures are already the right size and format, and have to line up to the pixel.
  { rules: { '@next/next/no-img-element': 'off' } },
];

export default config;
