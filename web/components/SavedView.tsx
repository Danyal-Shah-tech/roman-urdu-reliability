'use client';

import type { Review } from '@/lib/decision';

import { SavedActions } from './Actions';
import { Decision } from './Decision';

const nothing = { same: 0, urdu: 0, empty: 0 };

export function SavedView({ id, title, line, reviews, link }: { id: string; title: string; line: number; reviews: Review[]; link: string | null }) {
  return <Decision title={title} reading={{ reviews, skipped: nothing }} line={line} fixed actions={(shown) => <SavedActions id={id} link={link} shown={shown} />} />;
}

export function SharedView({ title, line, reviews }: { title: string; line: number; reviews: Review[] }) {
  return <Decision title={title} reading={{ reviews, skipped: nothing }} line={line} play fixed note="Someone pasted these reviews and shared the result. Teesra can’t check where they came from." />;
}
