import type { Metadata } from 'next';
import Link from 'next/link';

import { SignOut } from '@/components/Account';
import { DeleteAccount } from '@/components/Delete';
import { SignInHere } from '@/components/SignInHere';
import { CALLS, TOPICS, topicList } from '@/lib/decision';
import { currentUser } from '@/lib/server/auth';
import { listSaved } from '@/lib/server/saved';

export const metadata: Metadata = { title: 'Saved decisions', robots: { index: false } };

const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export default async function SavedPage() {
  const user = await currentUser();
  if (!user) return <SignInHere title="Saved decisions" text="Sign in to see the decisions you saved." />;
  const saved = await listSaved(user.id);
  const topics = topicList.filter((topic) => saved.some((row) => row.calls[topic]));

  return (
    <main className="plain plain-wide">
      <h1>Saved decisions</h1>
      <p>
        Signed in as {user.email}. <SignOut />
      </p>
      {saved.length === 0 ? (
        <div className="nothing">
          <p>Nothing saved yet. Ask for a decision, give it a name and save it. Save two products and you can compare them here.</p>
          <Link className="button" href="/#paste">
            Put reviews in
          </Link>
        </div>
      ) : (
        <div className="compare" tabIndex={0} role="region" aria-label="Saved decisions, side by side">
          <table>
            <thead>
              <tr>
                <th scope="col">Product</th>
                {topics.map((topic) => (
                  <th key={topic} scope="col">
                    {TOPICS[topic]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {saved.map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    <Link href={`/saved/${row.id}`}>{row.title}</Link>
                    <span>
                      {row.howMany} {row.howMany === 1 ? 'review' : 'reviews'}
                      {row.stars !== null && `, ${row.stars.toFixed(1)} stars`}, {day(row.savedOn)}
                      {row.shared && ', has a link'}
                    </span>
                  </th>
                  {topics.map((topic) => {
                    const call = row.calls[topic];
                    return (
                      <td key={topic} className={call ? `cell-${call}` : undefined}>
                        {call ? CALLS[call] : 'Not mentioned'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <DeleteAccount />
    </main>
  );
}
