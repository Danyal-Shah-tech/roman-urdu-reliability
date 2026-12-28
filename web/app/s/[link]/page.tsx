import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { SharedView } from '@/components/SavedView';
import { headline, rowsOf, summary } from '@/lib/decision';
import { accountsReady } from '@/lib/server/db';
import { openLink } from '@/lib/server/saved';

interface Props {
  params: Promise<{ link: string }>;
}
const open = async ({ params }: Props) => (accountsReady ? openLink((await params).link) : null);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const shared = await open(props);
  if (!shared) return { robots: { index: false } };
  const rows = rowsOf(shared.reviews, shared.line);
  return { title: `${shared.title}: ${headline(rows)}`, description: summary(shared.reviews, rows), robots: { index: false } };
}

export default async function Shared(props: Props) {
  const shared = await open(props);
  if (!shared) notFound();
  return (
    <>
      <SharedView {...shared} />
      <section className="wrap next" aria-labelledby="next">
        <h2 id="next">Ask about something you want to buy</h2>
        <p>
          <Link className="button" href="/#paste">
            Put reviews in
          </Link>
        </p>
      </section>
    </>
  );
}
