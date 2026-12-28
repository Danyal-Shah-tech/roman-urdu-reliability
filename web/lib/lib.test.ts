import assert from 'node:assert/strict';
import { test } from 'node:test';

import { asText, callFor, correct, headline, hidden, marked, rowsOf, shareRange, summary, type Review, type Says } from './decision.ts';
import { fromBox, fromPageText, join, toLine } from './paste.ts';
import { cells, fromTable } from './table.ts';

const review = (says: Says, stars: number | null = null, topic: 'size' | 'price' = 'size'): Review => ({
  text: 'size chota hai',
  stars,
  says,
  why: [],
  topics: { [topic]: { says, strength: 2, piece: [0, 14], why: [[5, 10]] } },
});
const many = (happy: number, unhappy: number, topic: 'size' | 'price' = 'size') => [
  ...Array.from({ length: happy }, () => review('happy', 5, topic)),
  ...Array.from({ length: unhappy }, () => review('unhappy', 4, topic)),
];

test('the three calls, and too few to call', () => {
  assert.equal(callFor(57, 27, 0.25), 'out');
  assert.equal(callFor(63, 26, 0.25), 'close');
  assert.equal(callFor(53, 3, 0.25), 'in');
  assert.equal(callFor(3, 4, 0.25), 'few');
  assert.equal(callFor(57, 27, 0.5), 'in');
});

test('more reviews narrow the range', () => {
  const [low, high] = shareRange(3, 10);
  const [lower, higher] = shareRange(300, 1000);
  assert.ok(low < lower && lower < 0.3 && 0.3 < higher && higher < high);
  assert.deepEqual(shareRange(0, 0), [0, 1]);
});

test('headlines', () => {
  const said = (...parts: Review[][]) => headline(rowsOf(parts.flat(), 0.25));
  assert.equal(said(many(5, 9)), 'Size is out');
  assert.equal(said(many(5, 9), many(4, 12, 'price')), 'Price and size are out');
  assert.equal(said(many(20, 0)), 'Not out');
  assert.equal(said(many(9, 3)), 'Umpire’s call on size');
  assert.equal(said(many(1, 1)), 'Too few reviews to call');
  assert.equal(said([]), 'Too few reviews to call');
});

test('a correction changes the count, and only there', () => {
  const before = many(5, 9);
  const after = correct(before, 13, 'size', 'happy');
  assert.equal(rowsOf(after, 0.25)[0].unhappy, 8);
  assert.equal(after[13].topics.size?.corrected, true);
  assert.equal(rowsOf(before, 0.25)[0].unhappy, 9);
});

test('good stars with a complaint', () => {
  assert.equal(hidden(many(5, 9)).length, 9);
  assert.equal(hidden([review('unhappy', 1), review('unhappy')]).length, 0);
});

test('the summary and the message', () => {
  const reviews = many(5, 9);
  const rows = rowsOf(reviews, 0.25);
  assert.equal(summary(reviews, rows), '14 reviews, 4.4 stars on average. Of the 14 buyers with a clear view on size, 9 are unhappy with it.');
  assert.match(asText('Kurta', reviews, rows, 'https://x'), /^Kurta: Size is out\n14 reviews read by Teesra\n\nSize: Out \(5 happy, 9 unhappy\)\n\nhttps:\/\/x$/);
});

test('the words that decided are marked in place', () => {
  assert.deepEqual(marked('size chota hai', [0, 14], [[5, 10]]), [
    { text: 'size ', marked: false },
    { text: 'chota', marked: true },
    { text: ' hai', marked: false },
  ]);
});

test('one review on each line, stars in front or not', () => {
  assert.deepEqual(fromBox('5★ acha hai\n\n1 star: bekar\n4* theek\nkoi masla nahi\n12\nVerified Purchase\n'), [
    { text: 'acha hai', stars: 5 },
    { text: 'bekar', stars: 1 },
    { text: 'theek', stars: 4 },
    { text: 'koi masla nahi', stars: null },
  ]);
  assert.deepEqual(fromBox(toLine({ text: 'acha', stars: 3 })), [{ text: 'acha', stars: 3 }]);
});

test('reviews of several lines with a gap between them', () => {
  assert.deepEqual(
    fromBox('acha hai\nsize bhi theek\n\nbekar\nmat lena\n\nbas theek').map((r) => r.text),
    ['acha hai size bhi theek', 'bekar mat lena', 'bas theek'],
  );
});

test('plain text copied from Daraz on a computer', () => {
  const text = `Ratings & Reviews of Shirt\n4.6/5\n437 Ratings\nProduct Reviews\nFilter:All star\nSort:Relevance\nTest B.Verified Purchase\nMaterial Quality:good Fit:good\nColor Family:Blue, Size:Int:M\n0\nA***n\nkapra acha hai\nsize theek\nColor Family:Red, Size:Int:L\n3\n1234...88`;
  assert.deepEqual(
    fromPageText(text)?.map((r) => r.text),
    ['Material Quality:good Fit:good', 'kapra acha hai size theek'],
  );
});

test('a phone screenshot of Daraz, as it is read', () => {
  const text = `« product-reviews\n(1 Mahnoor K. * kk\n22 May 2025 | Color Family:Navy, Size:Int:L\nsize chota hai\nwapis kar diya\nSeller Replied:\nthanks for sharing\n5 Likes 0 Comment\n(B] Bilal\n10 Nov 2025 | Color Family:Navy\nFit:\nsame size\n0 Likes 0 Comment`;
  assert.deepEqual(
    fromPageText(text)?.map((r) => r.text),
    ['size chota hai wapis kar diya', 'Fit: same size'],
  );
  assert.equal(fromPageText('acha hai\nbekar hai'), null);
});

test('overlapping screenshots don’t count a review twice', () => {
  const whole = { text: 'size chota hai aur kapra bhi patla hai wapis kar diya', stars: null };
  const cut = { text: 'size chota hai aur kapra bhi patla', stars: 2 };
  assert.deepEqual(join([cut], [whole]), { all: [{ ...whole, stars: 2 }], added: 0 });
  assert.equal(join([whole], [cut]).all.length, 1);
  assert.equal(join([{ text: 'acha', stars: null }], [{ text: 'acha hai', stars: null }]).added, 1);
});

test('spreadsheets', () => {
  assert.deepEqual(cells('a;b\n"x;1";"two\nlines"'), [['a', 'b'], ['x;1', 'two\nlines']]); // prettier-ignore
  assert.deepEqual(fromTable('Product_ID,Rating,Reviews\nM1,5,acha hai\nM1,9,bekar'), [
    { text: 'acha hai', stars: 5 },
    { text: 'bekar', stars: null },
  ]);
  assert.deepEqual(fromTable('acha hai\nbekar'), [
    { text: 'acha hai', stars: null },
    { text: 'bekar', stars: null },
  ]);
});
