// Runs before every build: each SQL file in db/ is applied once, in order, all in one go or not at all.
import { readdir, readFile } from 'node:fs/promises';

import pg from 'pg';

import { databaseUrl } from '../lib/server/database-url.ts';

const url = databaseUrl();
if (!url) {
  console.log('No DATABASE_URL, so this build has no accounts.');
  process.exit(0);
}

const folder = new URL('../db/', import.meta.url);
const files = (await readdir(folder)).filter((name) => name.endsWith('.sql')).sort();
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query('begin');
  await client.query("select pg_advisory_xact_lock(hashtext('teesra migrations'))"); // two builds at once take turns
  await client.query('create table if not exists migration (name text primary key, run_at timestamptz not null default now())');
  const { rows } = await client.query<{ name: string }>('select name from migration');
  const done = new Set(rows.map((row) => row.name));
  for (const name of files.filter((file) => !done.has(file))) {
    await client.query(await readFile(new URL(name, folder), 'utf8'));
    await client.query('insert into migration (name) values ($1)', [name]);
    console.log(`Applied ${name}`);
  }
  await client.query('commit');
} catch (error) {
  await client.query('rollback');
  throw error;
} finally {
  await client.end();
}
