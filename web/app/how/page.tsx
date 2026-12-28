import type { Metadata } from 'next';

import { TrySentence } from '@/components/TrySentence';
import scores from '@/data/scores.json';
import { REPO } from '@/lib/site';

export const metadata: Metadata = {
  title: 'How it decides',
  description: 'How Teesra reads Roman Urdu reviews, how often it is right, and where it goes wrong.',
};

const { firstLook, respelled, spellings, agree } = scores;
const percent = (part: number, whole = 1, digits = 0) => `${((100 * part) / whole).toFixed(digits)}%`;
const meanings: Record<string, string> = { bohat: 'very', nahi: 'not', istemaal: 'use', behtareen: 'excellent' };

export default function How() {
  const { whole, topics } = firstLook;
  return (
    <main className="how">
      <div className="how-head">
        <div className="wrap">
          <h1>How it decides</h1>
          <p>No one has to trust an umpire who won’t explain the call. Here is all of it.</p>
        </div>
      </div>

      <section className="wrap how-try" aria-labelledby="try">
        <h2 id="try">Watch it read</h2>
        <p>It cuts a review where the subject changes, finds what each part is about, and weighs the words. The marked words are the ones that decided it.</p>
        <TrySentence />
      </section>

      <section className="wrap" aria-labelledby="right">
        <h2 id="right">How often it’s right</h2>
        <p>
          {firstLook.reviews} real reviews were read and judged one by one, then given to an engine that had never seen a review of those products. This was its first try. The mistakes it made have been worked on since.
        </p>
        <div className="scores">
          <div>
            <h3>The whole review</h3>
            <p className="score">
              {whole.right} of {whole.answered}
            </p>
            <p>right when it called a review happy or unhappy. It said “not clear” for {whole.clear - whole.answered} more.</p>
          </div>
          <div>
            <h3>One thing in it, like size</h3>
            <p className="score">
              {topics.right} of {topics.answered}
            </p>
            <p>right when it called it. It missed, or wasn’t sure about, {topics.clear - topics.answered} more.</p>
          </div>
        </div>
      </section>

      <section className="wrap" aria-labelledby="spell">
        <h2 id="spell">One word, many spellings</h2>
        <p>
          Roman Urdu has no fixed spelling. Teesra groups spellings by how they sound and by the words people use around them, so what it learns from one counts for all. It knows{' '}
          {spellings.words.toLocaleString('en')} words that people spell in more than one way.
        </p>
        <dl className="spellings">
          {Object.entries(spellings.examples)
            .filter(([word]) => word in meanings)
            .map(([word, all]) => (
              <div key={word}>
                <dt>
                  {word} <span>({meanings[word]})</span>
                </dt>
                <dd lang="ur-Latn">{all.slice(1, 11).join(', ')}</dd>
              </div>
            ))}
        </dl>
        <p>
          When the same review was spelled another way, the answer stayed the same {percent(1 - respelled.grouped)} of the time, and {percent(respelled.sameWordsGrouped)} of the words behind it did
          too.
        </p>
      </section>

      <section className="wrap" aria-labelledby="line">
        <h2 id="line">Where the line is</h2>
        <p>
          Teesra counts the buyers with a clear view on something and works out the share who complain. It gives it out when that is more than 1 in 4, and you can move that line. A few reviews can
          mislead, so it also works out how far off the share could be. If the line is inside that range, the reviews can’t settle it, and it’s the umpire’s call.
        </p>
      </section>

      <section className="wrap" aria-labelledby="wrong">
        <h2 id="wrong">Where it goes wrong</h2>
        <ul className="limits">
          <li>It can’t tell a fake review from a real one. It only reads what it’s given.</li>
          <li>Sarcasm goes over its head. “Wah, kya quality hai” sounds happy to it.</li>
          <li>It doesn’t read Urdu script yet, only Roman Urdu and English.</li>
          <li>Long reviews that change their mind halfway are the hardest. You can correct any reading, and the call follows.</li>
          <li>Stars can’t be read from every shop. Without them you still get the calls, but not “Good stars, bad news”.</li>
        </ul>
      </section>

      <section className="wrap" aria-labelledby="learned">
        <h2 id="learned">What it learned from</h2>
        <p>
          It learned from buyers’ own stars, not from labels someone else added. On the reviews judged for the test, the stars agreed {percent(agree.stars)} of the time, and the labels that came with
          the Daraz data only {percent(agree.labels)}. The engine is written from scratch in Python with NumPy. No AI service is called, and nothing you paste is used to teach it.{' '}
          <a href={REPO}>The code, the data and every number here</a> are open.
        </p>
      </section>
    </main>
  );
}
