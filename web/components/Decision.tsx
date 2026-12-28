'use client';

import { useMemo, useState, type ReactNode } from 'react';

import {
  callFor, CALLS, correct, FEWEST, headline, hidden, lineName, LINES, mentions, quoteFor, rowsOf, share, shareRange, summary, TOPICS, total, USUAL_LINE,
  type Found, type Reading, type Review, type Row, type Says, type Topic,
} from '@/lib/decision'; // prettier-ignore

import { Quote } from './Quote';
import { Wicket } from './Wicket';

export interface Shown {
  title: string;
  reviews: Review[];
  line: number;
  rows: Row[];
}

interface Props {
  title: string;
  reading: Reading;
  line?: number;
  play?: boolean;
  picks?: Partial<Record<Topic, [number, string]>>;
  english?: Record<number, string>;
  /** What can be done with this decision: save it, share it, delete it. */
  actions?: (shown: Shown) => ReactNode;
  /** Where the reviews came from. */
  note?: ReactNode;
  /** On a page someone shared, nothing can be changed. */
  fixed?: boolean;
}

const percent = (part: number, whole: number) => `${(100 * part) / whole}%`;
const saysNames: Record<Says, string> = { unhappy: 'Unhappy', unclear: 'Not clear', happy: 'Happy' };

export function Decision({ title, reading, line: first = USUAL_LINE, play = false, picks, english, actions, note, fixed = false }: Props) {
  const [reviews, setReviews] = useState(reading.reviews);
  const [line, setLine] = useState(first);
  const rows = useMemo(() => rowsOf(reviews, line), [reviews, line]);
  const starred = useMemo(() => hidden(reviews), [reviews]);
  const { same, urdu } = reading.skipped;
  const words = headline(rows);
  const called = rows.some((row) => row.call !== 'few');

  return (
    <main className="decision">
      <section className="pitch pitch-decision">
        <div className="ground" aria-hidden="true" />
        <Wicket rows={rows} play={play} />
        <div className="pitch-words">
          {title && <p className="pitch-title">{title}</p>}
          <h1 aria-live="polite" className={words.length > 16 ? 'long' : undefined}>
            {words}
          </h1>
          <p>{summary(reviews, rows)}</p>
        </div>
      </section>

      <section className="wrap wrote" aria-labelledby="wrote">
        <div className="wrote-head">
          <h2 id="wrote">What buyers wrote</h2>
          <ul className="key" aria-hidden="true">
            <li className="key-happy">happy</li>
            <li className="key-unclear">not clear</li>
            <li className="key-unhappy">unhappy</li>
          </ul>
        </div>
        {rows.length ? (
          <ul className="rows">
            {rows.map((row) => (
              <TopicRow
                key={row.topic}
                row={row}
                line={line}
                reviews={reviews}
                pick={picks?.[row.topic]}
                onCorrect={fixed ? undefined : (index, says) => setReviews(correct(reviews, index, row.topic, says))}
              />
            ))}
          </ul>
        ) : (
          <p className="none">These reviews don’t mention size, quality, colour, price, delivery or performance.</p>
        )}
        <div className="under-rows">
          {fixed ? (
            <p>Something is given out when more than {lineName(line)} buyers complain about it.</p>
          ) : (
            <label className="line-pick">
              Give it out when more than{' '}
              <select value={line} onChange={(event) => setLine(Number(event.target.value))}>
                {LINES.map((value) => (
                  <option key={value} value={value}>
                    {lineName(value)}
                  </option>
                ))}
              </select>{' '}
              buyers complain
            </label>
          )}
          {!called && rows.length > 0 && <p>Paste more reviews to get a call. It takes {FEWEST} buyers with a clear view on the same thing.</p>}
          {(same > 0 || urdu > 0) && (
            <p>
              {same > 0 && `${same === 1 ? 'One review was' : `${same} reviews were`} in there twice and counted once. `}
              {urdu > 0 && `${urdu === 1 ? 'One is' : `${urdu} are`} in Urdu script, which Teesra can’t read yet.`}
            </p>
          )}
          {note && <p>{note}</p>}
        </div>
      </section>

      {actions && <section className="wrap actions-bar">{actions({ title, reviews, line, rows })}</section>}

      {starred.length > 0 && <GoodStars reviews={reviews} starred={starred} english={english} />}
    </main>
  );
}

function TopicRow({ row, line, reviews, pick, onCorrect }: { row: Row; line: number; reviews: Review[]; pick?: [number, string]; onCorrect?: (index: number, says: Says) => void }) {
  const [open, setOpen] = useState(false);
  const name = TOPICS[row.topic];
  const all = total(row);
  const [low, high] = shareRange(row.unhappy, row.happy + row.unhappy);
  const chosen = pick && reviews[pick[0]]?.topics[row.topic];
  const best = chosen && pick ? { index: pick[0], review: reviews[pick[0]], mention: chosen } : quoteFor(reviews, row);
  const call = callFor(row.happy, row.unhappy, line);
  const list = `list-${row.topic}`;
  return (
    <li className={`row row-${call}`}>
      <h3>{name}</h3>
      <p className="call">{CALLS[call]}</p>
      <div className="tally">
        <div className="bar" aria-hidden="true">
          {row.happy > 0 && <span className="bar-happy" style={{ width: percent(row.happy, all) }} />}
          {row.unclear > 0 && <span className="bar-unclear" style={{ width: percent(row.unclear, all) }} />}
          {row.unhappy > 0 && <span className="bar-unhappy" style={{ width: percent(row.unhappy, all) }} />}
        </div>
        <p>
          <b>
            {all} {all === 1 ? 'mentions' : 'mention'} it
          </b>
          <span>
            {row.happy} happy, {row.unclear > 0 && `${row.unclear} not clear, `}
            {row.unhappy} unhappy
          </span>
        </p>
      </div>
      <div className="row-quote">{best && <Quote review={best.review} mention={best.mention} english={chosen ? pick?.[1] : undefined} />}</div>
      <button type="button" className="as-link row-more" aria-expanded={open} aria-controls={list} onClick={() => setOpen(!open)}>
        {open ? 'Close' : all === 1 ? 'Read it' : `Read all ${all}`}
        <span className="unseen"> about {name.toLowerCase()}</span>
      </button>
      <div id={list} className="row-list" hidden={!open}>
        {open && (
          <>
            {call !== 'few' && (
              <p className="range">
                {Math.round(share(row) * 100)}% of the buyers with a clear view are unhappy. With this many reviews, the true share is probably between {Math.round(low * 100)}% and{' '}
                {Math.round(high * 100)}%.{call === 'close' && ` Your line, ${lineName(line)}, is inside that range, so it’s the umpire’s call.`}
              </p>
            )}
            <Mentions reviews={reviews} topic={row.topic} onCorrect={onCorrect} />
          </>
        )}
      </div>
    </li>
  );
}

function Mentions({ reviews, topic, onCorrect }: { reviews: Review[]; topic: Topic; onCorrect?: (index: number, says: Says) => void }) {
  // The order is fixed when the list opens, so a review doesn't jump away when its reading is changed.
  const [start] = useState(() => (['unhappy', 'unclear', 'happy'] as Says[]).flatMap((says) => mentions(reviews, topic, says).map((found) => found.index)));
  const [most, setMost] = useState(12);
  const found = start.flatMap((index): Found[] => {
    const mention = reviews[index].topics[topic];
    return mention ? [{ index, review: reviews[index], mention }] : [];
  });
  return (
    <>
      <ul className="mentions">
        {found.slice(0, most).map(({ index, review, mention }) => (
          <li key={index}>
            <Quote review={review} mention={mention} />
            {onCorrect ? (
              <label className={`reading reading-${mention.says}`}>
                <span className="unseen">This review sounds</span>
                <select value={mention.says} onChange={(event) => onCorrect(index, event.target.value as Says)}>
                  {Object.entries(saysNames).map(([says, name]) => (
                    <option key={says} value={says}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <span className={`reading reading-${mention.says}`}>{saysNames[mention.says]}</span>
            )}
          </li>
        ))}
      </ul>
      {found.length > most && (
        <button type="button" className="button button-plain" onClick={() => setMost(most + 24)}>
          Show {Math.min(24, found.length - most)} more
        </button>
      )}
      {onCorrect && <p className="small">Did it read one wrong? Change it, and the call follows.</p>}
    </>
  );
}

function GoodStars({ reviews, starred, english }: { reviews: Review[]; starred: ReturnType<typeof hidden>; english?: Record<number, string> }) {
  const [most, setMost] = useState(3);
  const good = reviews.filter((review) => (review.stars ?? 0) >= 4).length;
  // On the examples, the ones with an English line come first.
  const list = english ? [...starred].sort((a, b) => Number(reviews.indexOf(b.review) in english) - Number(reviews.indexOf(a.review) in english)) : starred;
  return (
    <section className="good-stars" aria-labelledby="stars">
      <div className="wrap">
        <h2 id="stars">Good stars, bad news</h2>
        <p>
          {starred.length} of the {good} reviews with 4 or 5 stars still {starred.length === 1 ? 'describes' : 'describe'} a problem.
        </p>
        <ul>
          {list.slice(0, most).map(({ review, topic, mention }) => (
            <li key={reviews.indexOf(review)}>
              <h3>{TOPICS[topic]}</h3>
              <Quote review={review} mention={mention} english={english?.[reviews.indexOf(review)]} />
            </li>
          ))}
        </ul>
        {starred.length > most && (
          <button type="button" className="button button-white" onClick={() => setMost(most + 12)}>
            Read {Math.min(12, starred.length - most)} more
          </button>
        )}
      </div>
    </section>
  );
}
