import { marked, type Mention, type Review, type Span } from '@/lib/decision';

import { Stars } from './Stars';

const SHORT = 22;

/** The stretch to show: a short review whole, and from a long one only the part about this. */
export const shown = (review: Review, mention: Mention): Span =>
  review.text.trim().split(/\s+/).length <= SHORT ? [0, review.text.length] : mention.piece;

/** A buyer's own words, with the ones that decided the reading underlined. */
export function Quote({ review, mention, english, whole = false }: { review: Review; mention: Mention; english?: string; whole?: boolean }) {
  const [from, to] = whole ? [0, review.text.length] : shown(review, mention);
  return (
    <blockquote className={`quote quote-${mention.says}`}>
      <p>
        {from > 0 && '… '}
        {marked(review.text, [from, to], mention.why).map((part, i) => (part.marked ? <mark key={i}>{part.text}</mark> : part.text))}
        {to < review.text.length && ' …'}
      </p>
      {(review.stars || english) && (
        <footer>
          {review.stars && <Stars given={review.stars} />}
          {english && <span>“{english}”</span>}
        </footer>
      )}
    </blockquote>
  );
}
