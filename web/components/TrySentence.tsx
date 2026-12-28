'use client';

import { useEffect, useId, useState } from 'react';

import { marked, TOPICS, topicList, type Reading, type Says } from '@/lib/decision';

const first = 'kapra acha hai par size chota hai';
const names: Record<Says, string> = { happy: 'happy', unclear: 'not clear', unhappy: 'unhappy' };
const samples = [first, 'quality theek hai koi masla nahi lekin delivery bht late thi', 'rang tasveer se alag hai, wapis kar diya', 'price kam hai aur kaam bhi acha karta hai'];

/** One sentence at a time, to see how it reads. */
export function TrySentence() {
  const [text, setText] = useState(first);
  const [reading, setReading] = useState<Reading | null>(null);
  const [problem, setProblem] = useState('');
  const id = useId();

  useEffect(() => {
    const said = text.trim();
    if (!said) return;
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      try {
        const response = await fetch('/api/decide', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reviews: [{ text: said }] }),
          signal: stop.signal,
        });
        const answer = await response.json();
        setProblem(response.ok ? '' : answer.message);
        if (response.ok) setReading(answer);
      } catch {
        if (!stop.signal.aborted) setProblem('The umpire didn’t answer. Check your connection and try again.');
      }
    }, 250);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [text]);

  const review = text.trim() ? reading?.reviews[0] : undefined;
  const heard = review ? topicList.flatMap((topic) => (review.topics[topic] ? [{ topic, ...review.topics[topic] }] : [])) : [];
  return (
    <div className="try">
      <label htmlFor={id}>Write a review the way you’d type it</label>
      <textarea id={id} value={text} rows={2} maxLength={400} spellCheck={false} onChange={(event) => setText(event.target.value)} />
      <div className="try-samples">
        {samples.slice(1).map((sample) => (
          <button key={sample} type="button" className="as-link" onClick={() => setText(sample)}>
            {sample}
          </button>
        ))}
      </div>
      <div className="try-answer" aria-live="polite">
        {review && (
          <>
            <p className={`try-whole says-${review.says}`}>
              Sounds {names[review.says]}
              {heard.length > 1 && ' on the whole'}
            </p>
            <ul>
              {heard.map(({ topic, says, piece, why }) => (
                <li key={topic}>
                  <strong>{TOPICS[topic]}</strong>
                  <span className={`says-${says}`}>{names[says]}</span>
                  <q>{marked(review.text, piece, why).map((part, i) => (part.marked ? <mark key={i}>{part.text}</mark> : part.text))}</q>
                </li>
              ))}
            </ul>
            {!heard.length && <p>It doesn’t mention size, quality, colour, price, delivery or performance.</p>}
          </>
        )}
        <p className="problem" role="alert">
          {problem}
        </p>
      </div>
    </div>
  );
}
