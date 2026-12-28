'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';

import { readDecision, type Fresh as FreshDecision } from '@/lib/session';

import { FreshActions } from './Actions';
import { Decision } from './Decision';

const never = () => () => {};
let last: FreshDecision | null | undefined;
let raw = '';
const read = () => {
  // The same object every time, until something new is stored.
  const now = sessionStorage.getItem('teesra:decision') ?? '';
  if (last === undefined || now !== raw) {
    raw = now;
    last = readDecision();
  }
  return last;
};

/** The decision that was just asked for. It lives in this tab only. */
export function Fresh() {
  const fresh = useSyncExternalStore(
    never,
    () => {
      try {
        return read();
      } catch {
        return null;
      }
    },
    () => undefined,
  );
  if (fresh === undefined) return <main className="decision decision-wait" aria-busy="true" />;
  if (fresh === null)
    return (
      <main className="plain">
        <h1>Nothing to decide yet</h1>
        <p>Decisions stay in the tab where you asked for them, unless you save them.</p>
        <Link className="button" href="/#paste">
          Put reviews in
        </Link>
      </main>
    );
  return <Decision title={fresh.name} reading={fresh.reading} play actions={(shown) => <FreshActions shown={shown} />} />;
}
