import Link from 'next/link';

import { Ask } from '@/components/Ask';
import { Wicket } from '@/components/Wicket';
import { CALLS, headline, rowsOf, TOPICS, USUAL_LINE } from '@/lib/decision';
import { examples } from '@/lib/examples';

export default function Home() {
  const shirts = rowsOf(examples.shirts.reading.reviews, USUAL_LINE);
  const of = (topic: string) => shirts.find((row) => row.topic === topic)!;
  const [price, colour, size] = ['price', 'colour', 'size'].map(of);
  return (
    <main>
      <section className="pitch pitch-front">
        <div className="ground" aria-hidden="true" />
        <Wicket rows={shirts} />
        <div className="pitch-words">
          <h1>Review the reviews</h1>
          <p>Stars are the first call. Teesra is the third umpire: it reads what buyers wrote, in Roman Urdu or English, and tells you what stands and what falls.</p>
        </div>
        <Ask />
      </section>

      <section className="clay" aria-labelledby="examples">
        <div className="wrap">
          <h2 id="examples">Or try a real one</h2>
          <ul className="examples">
            {Object.values(examples).map(({ name, title, reading }) => {
              const rows = rowsOf(reading.reviews, USUAL_LINE);
              return (
                <li key={name}>
                  <Link href={`/example/${name}`}>
                    <strong>{headline(rows)}</strong>
                    <span>
                      {title}, {reading.reviews.length} reviews
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="clay" aria-labelledby="calls">
        <div className="wrap">
          <h2 id="calls">Three calls, like in cricket</h2>
          <div className="calls">
            <div>
              <h3>{CALLS.in}</h3>
              <p>
                Buyers who mention it are happy. In the t-shirt pack, {price.happy} like the {TOPICS.price.toLowerCase()} and {price.unhappy} don’t.
              </p>
            </div>
            <div>
              <h3>{CALLS.close}</h3>
              <p>
                Too close to say. {colour.unhappy} buyers are unhappy with the colour and {colour.happy} are happy, so Teesra shows you their words and you decide.
              </p>
            </div>
            <div>
              <h3>{CALLS.out}</h3>
              <p>
                A real problem. {size.unhappy} of the {size.happy + size.unhappy} buyers with a clear view on {TOPICS.size.toLowerCase()} are unhappy with it, and some of them still gave 4 stars.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="getting" aria-labelledby="getting">
        <div className="wrap">
          <h2 id="getting">Getting the reviews in</h2>
          <dl>
            <div>
              <dt>On a computer</dt>
              <dd>
                Open the product, select its reviews, copy, and paste them above. Daraz shows a few at a time, so go to its next page and paste again. The stars come along, and buyers’ names
                are left out.
              </dd>
            </div>
            <div>
              <dt>On a phone</dt>
              <dd>
                Daraz doesn’t let you copy there. Tap “View All” on the ratings, take screenshots as you scroll, and add them all at once. They’re read on your phone and never sent anywhere.
              </dd>
            </div>
            <div>
              <dt>For your own shop</dt>
              <dd>Add a CSV file with a column of reviews. If it has a column of ratings, those are read too.</dd>
            </div>
          </dl>
          <p className="promise">Nothing you put in is kept, unless you sign in and save it.</p>
        </div>
      </section>
    </main>
  );
}
