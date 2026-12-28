// Turns the engine's readings into calls. It happens here, not in the engine, because the
// line can be moved and a reading can be corrected, and the calls have to follow at once.

export const TOPICS = { size: 'Size', quality: 'Quality', colour: 'Colour', price: 'Price', delivery: 'Delivery', works: 'Performance' } as const;
export type Topic = keyof typeof TOPICS;
export const topicList = Object.keys(TOPICS) as Topic[];

export type Says = 'happy' | 'unclear' | 'unhappy';
export type Call = 'out' | 'close' | 'in' | 'few';
export const CALLS: Record<Call, string> = { out: 'Out', close: 'Umpire’s call', in: 'Not out', few: 'Too few to call' };

/** Start and end of a stretch of text. */
export type Span = [number, number];

export interface Mention {
  says: Says;
  strength: number;
  piece: Span;
  why: Span[];
  /** Set when someone changed what the engine read. */
  corrected?: true;
}

export interface Review {
  text: string;
  stars: number | null;
  says: Says;
  why: Span[];
  topics: Partial<Record<Topic, Mention>>;
}

export interface Reading {
  reviews: Review[];
  skipped: { same: number; urdu: number; empty: number };
}

/** Out when more than this share of buyers complain. */
export const LINES = [0.1, 0.2, 0.25, 0.33, 0.5] as const;
export const USUAL_LINE = 0.25;
export const lineName = (line: number) => (line === 0.5 ? '1 in 2' : line === 0.33 ? '1 in 3' : `1 in ${Math.round(1 / line)}`);

export const FEWEST = 8; // with fewer clear views than this there is nothing to call
const MARGIN = 1.2816; // four times in five, the true share is inside the range

/** Where the true share of complaints probably lies (Wilson's range). Few reviews make it wide. */
export function shareRange(unhappy: number, everyone: number): Span {
  if (!everyone) return [0, 1];
  const p = unhappy / everyone;
  const zz = MARGIN ** 2;
  const under = 1 + zz / everyone;
  const middle = (p + zz / (2 * everyone)) / under;
  const half = (MARGIN * Math.sqrt((p * (1 - p)) / everyone + zz / (4 * everyone ** 2))) / under;
  return [Math.max(0, middle - half), Math.min(1, middle + half)];
}

/** Only buyers whose view is clear are counted. If the line runs through the range, the reviews can't settle it. */
export function callFor(happy: number, unhappy: number, line: number): Call {
  if (happy + unhappy < FEWEST) return 'few';
  const [low, high] = shareRange(unhappy, happy + unhappy);
  return low > line ? 'out' : high < line ? 'in' : 'close';
}

export interface Row {
  topic: Topic;
  happy: number;
  unclear: number;
  unhappy: number;
  call: Call;
}

const order: Call[] = ['out', 'close', 'in', 'few'];

/** Every topic buyers mention, the worst first. */
export function rowsOf(reviews: Review[], line: number): Row[] {
  return topicList
    .map((topic) => {
      const count = { happy: 0, unclear: 0, unhappy: 0 };
      for (const review of reviews) {
        const mention = review.topics[topic];
        if (mention) count[mention.says]++;
      }
      return { topic, ...count, call: callFor(count.happy, count.unhappy, line) };
    })
    .filter((row) => row.happy + row.unclear + row.unhappy > 0)
    .sort((a, b) => order.indexOf(a.call) - order.indexOf(b.call) || b.unhappy - a.unhappy || total(b) - total(a));
}

export const total = (row: Row) => row.happy + row.unclear + row.unhappy;
export const share = (row: Row) => (row.happy + row.unhappy ? row.unhappy / (row.happy + row.unhappy) : 0);

const together = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const small = (row: Row) => TOPICS[row.topic].toLowerCase();
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function headline(rows: Row[]): string {
  const outs = rows.filter((row) => row.call === 'out');
  const close = rows.filter((row) => row.call === 'close');
  if (outs.length > 3) return `${['Four', 'Five', 'Six'][outs.length - 4]} things are out`;
  if (outs.length) return `${sentence(together(outs.map(small)))} ${outs.length === 1 ? 'is' : 'are'} out`;
  if (close.length > 2) return `Umpire’s call on ${['three', 'four', 'five', 'six'][close.length - 3]} things`;
  if (close.length) return `Umpire’s call on ${together(close.map(small))}`;
  return rows.some((row) => row.call === 'in') ? 'Not out' : 'Too few reviews to call';
}

export function averageStars(reviews: Review[]): number | null {
  const given = reviews.flatMap((review) => review.stars ?? []);
  return given.length ? given.reduce((a, b) => a + b, 0) / given.length : null;
}

/** The sentence under the headline. */
export function summary(reviews: Review[], rows: Row[]): string {
  const stars = averageStars(reviews);
  const start = `${reviews.length} ${reviews.length === 1 ? 'review' : 'reviews'}${stars === null ? '' : `, ${stars.toFixed(1)} stars on average`}.`;
  const [worst] = rows;
  if (!worst || worst.call === 'few') return `${start} It takes at least ${FEWEST} buyers with a clear view on the same thing to make a call.`;
  const clear = worst.happy + worst.unhappy;
  if (worst.call === 'out') return `${start} Of the ${clear} buyers with a clear view on ${small(worst)}, ${worst.unhappy} ${worst.unhappy === 1 ? 'is' : 'are'} unhappy with it.`;
  if (worst.call === 'close') return `${start} The reviews can’t settle it, so read a few and decide for yourself.`;
  return `${start} Most buyers are happy with everything they mention.`;
}

/** Good star ratings with a complaint in the words. */
export function hidden(reviews: Review[]): { review: Review; topic: Topic; mention: Mention }[] {
  return reviews
    .filter((review) => (review.stars ?? 0) >= 4)
    .flatMap((review) => {
      const worst = topicList
        .flatMap((topic) => (review.topics[topic]?.says === 'unhappy' ? [{ review, topic, mention: review.topics[topic] }] : []))
        .sort((a, b) => b.mention.strength - a.mention.strength)[0];
      return worst ? [worst] : [];
    })
    .sort((a, b) => quality(b.review, b.mention) - quality(a.review, a.mention));
}

const words = (text: string) => text.trim().split(/\s+/).length;

/** How well a mention works as a quote: clear, short, and with the words that decided it. */
function quality(review: Review, mention: Mention): number {
  const long = words(review.text.slice(...mention.piece));
  return Math.min(mention.strength, 4) + (mention.why.length ? 1.5 : 0) + (long < 3 ? -2 : long <= 16 ? 1.5 : long <= 26 ? 0 : -2);
}

export interface Found {
  index: number;
  review: Review;
  mention: Mention;
}

export const mentions = (reviews: Review[], topic: Topic, says?: Says): Found[] =>
  reviews
    .flatMap((review, index) => {
      const mention = review.topics[topic];
      return mention && (!says || mention.says === says) ? [{ index, review, mention }] : [];
    })
    .sort((a, b) => quality(b.review, b.mention) - quality(a.review, a.mention));

/** The review that best shows why the call went the way it did. */
export function quoteFor(reviews: Review[], row: Row): Found | undefined {
  const first: Says[] = row.call === 'in' || row.unhappy === 0 ? ['happy', 'unclear', 'unhappy'] : ['unhappy', 'unclear', 'happy'];
  for (const says of first) {
    const [best] = mentions(reviews, row.topic, says);
    if (best) return best;
  }
}

/** The stretch cut up into plain and marked parts. */
export function marked(text: string, [from, to]: Span, why: Span[]): { text: string; marked: boolean }[] {
  const parts: { text: string; marked: boolean }[] = [];
  let at = from;
  for (const [a, b] of [...why].sort((x, y) => x[0] - y[0])) {
    if (a < at || b > to) continue;
    if (a > at) parts.push({ text: text.slice(at, a), marked: false });
    parts.push({ text: text.slice(a, b), marked: true });
    at = b;
  }
  if (at < to) parts.push({ text: text.slice(at, to), marked: false });
  return parts;
}

export function correct(reviews: Review[], index: number, topic: Topic, says: Says): Review[] {
  return reviews.map((review, i) => {
    const mention = review.topics[topic];
    return i === index && mention ? { ...review, topics: { ...review.topics, [topic]: { ...mention, says, corrected: true } } } : review;
  });
}

/** The decision as a message for a friend. */
export function asText(name: string, reviews: Review[], rows: Row[], address: string): string {
  const lines = rows.filter((row) => row.call !== 'few').map((row) => `${TOPICS[row.topic]}: ${CALLS[row.call]} (${row.happy} happy, ${row.unhappy} unhappy)`);
  return [`${name ? `${name}: ` : ''}${headline(rows)}`, `${reviews.length} reviews read by Teesra`, '', ...lines, '', address].join('\n');
}
