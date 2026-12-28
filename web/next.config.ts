import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV === 'development';

// Scripts and styles may be inline because pages are prebuilt, but nothing may load from another site.
// The screenshot reader is WebAssembly, which has to be allowed by name.
const policy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  `connect-src 'self'${dev ? ' ws:' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const config: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'Content-Security-Policy', value: policy },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    },
  ],
  // On Vercel, vercel.json sends /api/decide to the Python service. Everywhere else, this does.
  rewrites: async () =>
    process.env.VERCEL ? [] : [{ source: '/api/decide', destination: `${process.env.ENGINE_URL ?? 'http://127.0.0.1:8000'}/api/decide` }],
};

export default config;
