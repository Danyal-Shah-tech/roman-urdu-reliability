import 'server-only';

import { randomBytes } from 'node:crypto';

import { z } from 'zod';

import { averageStars, headline, LINES, rowsOf, topicList, type Call, type Review, type Topic } from '../decision.ts';
import { pool } from './db.ts';

export const MOST_SAVED = 60;

const span = z.tuple([z.int().min(0).max(6000), z.int().min(0).max(6000)]);
const says = z.enum(['happy', 'unclear', 'unhappy']);
const mention = z.strictObject({ says, strength: z.number().min(0).max(100), piece: span, why: z.array(span).max(8), corrected: z.literal(true).optional() });
const review = z.strictObject({
  text: z.string().min(1).max(3000),
  stars: z.int().min(1).max(5).nullable(),
  says,
  why: z.array(span).max(8),
  topics: z.partialRecord(z.enum(topicList as [Topic, ...Topic[]]), mention),
});
export const toSave = z.strictObject({
  title: z.string().trim().min(1).max(80),
  line: z.number().refine((line) => (LINES as readonly number[]).includes(line)),
  reviews: z.array(review).min(1).max(500),
});

export interface SavedRow {
  id: string;
  title: string;
  headline: string;
  calls: Partial<Record<Topic, Call>>;
  howMany: number;
  stars: number | null;
  shared: boolean;
  savedOn: string;
}
export interface SavedDecision {
  id: string;
  title: string;
  line: number;
  reviews: Review[];
  link: string | null;
  savedOn: string;
}

const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
const DAY = `to_char(created_at at time zone 'utc', 'YYYY-MM-DD') as "savedOn"`;

// Except for a public link, every query names the owner, so a guessed id never reaches someone else's decisions.

export async function listSaved(userId: string): Promise<SavedRow[]> {
  const { rows } = await pool.query<SavedRow>(
    `select id, title, headline, calls, how_many as "howMany", stars, link is not null as shared, ${DAY} from saved where user_id = $1 order by created_at desc`,
    [userId],
  );
  return rows;
}

export async function openSaved(userId: string, id: string): Promise<SavedDecision | null> {
  if (!isId(id)) return null;
  const { rows } = await pool.query<SavedDecision>(`select id, title, line, reviews, link, ${DAY} from saved where user_id = $1 and id = $2`, [userId, id]);
  return rows[0] ?? null;
}

/** The new id, or null when there is no room left. The calls are worked out here, not taken from the page. */
export async function save(userId: string, { title, line, reviews }: z.infer<typeof toSave>): Promise<string | null> {
  const rows = rowsOf(reviews, line);
  const calls = Object.fromEntries(rows.map((row) => [row.topic, row.call]));
  const { rows: made } = await pool.query<{ id: string }>(
    `insert into saved (user_id, title, line, reviews, headline, calls, how_many, stars)
     select $1, $2, $3, $4, $5, $6, $7, $8 where (select count(*) from saved where user_id = $1) < $9 returning id`,
    [userId, title, line, JSON.stringify(reviews), headline(rows), JSON.stringify(calls), reviews.length, averageStars(reviews), MOST_SAVED],
  );
  return made[0]?.id ?? null;
}

export async function drop(userId: string, id: string): Promise<boolean> {
  if (!isId(id)) return false;
  const { rowCount } = await pool.query('delete from saved where user_id = $1 and id = $2', [userId, id]);
  return rowCount === 1;
}

/** Switches the public link on or off. A new link is made each time, so an old one never works again. */
export async function setLink(userId: string, id: string, on: boolean): Promise<{ link: string | null } | null> {
  if (!isId(id)) return null;
  const link = on ? randomBytes(16).toString('base64url') : null;
  const { rows } = await pool.query<{ link: string | null }>('update saved set link = $3 where user_id = $1 and id = $2 returning link', [userId, id, link]);
  return rows[0] ?? null;
}

export async function openLink(link: string): Promise<Omit<SavedDecision, 'id' | 'link'> | null> {
  if (!/^[\w-]{22}$/.test(link)) return null;
  const { rows } = await pool.query<Omit<SavedDecision, 'id' | 'link'>>(`select title, line, reviews, ${DAY} from saved where link = $1`, [link]);
  return rows[0] ?? null;
}
