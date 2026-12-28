import 'server-only';

import { createHash } from 'node:crypto';
import { headers } from 'next/headers';

import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';

import { siteUrl } from '../site.ts';
import { databaseUrl } from './database-url.ts';
import { accountsReady, pool } from './db.ts';

export const SHORTEST_PASSWORD = 10;

const { BETTER_AUTH_SECRET, VERCEL, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_BRANCH_URL, VERCEL_URL } = process.env;
// Sign-in answers only on these addresses: the public one and the ones Vercel gives each deployment.
const hosts = [new URL(siteUrl()).host, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_BRANCH_URL, VERCEL_URL].filter((host) => host !== undefined);

// Signs the session cookies. The database address already holds a long random password,
// so without a separate secret one is derived from it: a setting less to forget.
const secret =
  BETTER_AUTH_SECRET ||
  createHash('sha256')
    .update(`teesra sessions ${databaseUrl() ?? 'no accounts'}`)
    .digest('base64');

export const auth = betterAuth({
  appName: 'Teesra',
  database: pool,
  secret,
  baseURL: VERCEL ? { allowedHosts: hosts, protocol: 'https' } : { allowedHosts: [new URL(siteUrl()).host, 'localhost:*', '127.0.0.1:*'], protocol: 'auto' },
  emailAndPassword: { enabled: true, minPasswordLength: SHORTEST_PASSWORD },
  session: { expiresIn: 60 * 60 * 24 * 30 },
  // Every page asks who is signed in. For visitors without an account that needs no database, so let it sleep.
  rateLimit: { enabled: true, storage: 'database', customRules: { '/get-session': false } },
  user: { deleteUser: { enabled: true } },
  // Where someone signed in from isn't needed for anything here, so it isn't kept.
  databaseHooks: { session: { create: { before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }) } } },
  telemetry: { enabled: false },
  plugins: [nextCookies()],
});

/** The signed-in person's id and email, or null. */
export async function currentUser(): Promise<{ id: string; email: string } | null> {
  if (!accountsReady) return null;
  const session = await auth.api.getSession({ headers: await headers() });
  return session ? { id: session.user.id, email: session.user.email } : null;
}
