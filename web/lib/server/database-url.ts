/** Neon's Vercel integration sets DATABASE_URL. "verify-full" is what pg already does for "require", said plainly. */
export function databaseUrl(env: NodeJS.ProcessEnv = process.env): string | null {
  const url = env.DATABASE_URL || env.POSTGRES_URL;
  return url ? url.replace('sslmode=require', 'sslmode=verify-full') : null;
}
