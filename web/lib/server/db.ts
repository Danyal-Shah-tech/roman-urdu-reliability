import 'server-only';

import { attachDatabasePool } from '@vercel/functions';
import { Pool } from 'pg';

import { databaseUrl } from './database-url.ts';

const url = databaseUrl();

/** Accounts need a database. Without one everything still runs, it just can't be kept. */
export const accountsReady = url !== null;

export const pool = new Pool({ connectionString: url ?? undefined, max: 5, idleTimeoutMillis: 5000 });
attachDatabasePool(pool); // closes idle connections before Vercel puts the function to sleep
