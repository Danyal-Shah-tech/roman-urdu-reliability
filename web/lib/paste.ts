// Finds the reviews in whatever people paste. Names, dates and shop replies are dropped here,
// in the browser, so they never reach the engine.

export interface Found {
  text: string;
  stars: number | null;
}

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();
const starsIn = (text: string | null | undefined): number | null => {
  const said = text?.match(/([1-5])(?:[.,]\d)?\s*(?:out of\s*5|\/\s*5|stars?\b|★)/i);
  return said ? Number(said[1]) : null;
};

/** Text of an element, with a space where a new line or a new box starts. */
function textOf(element: Element | null | undefined): string {
  if (!element) return '';
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll('script, style, button, .a-offscreen').forEach((e) => e.remove());
  copy.querySelectorAll('br, p, div, li').forEach((e) => e.prepend(' '));
  return tidy(copy.textContent ?? '');
}

/** Daraz draws its stars. A drawn star that is lit has a yellow path; one that isn't has only grey ones. */
function drawnStars(item: Element): number | null {
  const stars = [...item.querySelectorAll('.i-rate-star')].filter((star) => !star.parentElement?.closest('.i-rate-star'));
  if (stars.length !== 5) return null;
  const lit = stars.filter((star) => [...star.querySelectorAll('path')].some((path) => /rgb\(25\d, ?(?:1[89]|2[01])\d, ?\d{1,2}\)|#ffc83c/i.test(path.getAttribute('style') ?? path.getAttribute('fill') ?? ''))).length;
  return lit || null;
}

interface Shop {
  item: string;
  text: (item: Element) => string;
  stars: (item: Element) => number | null;
}

const shops: Shop[] = [
  { item: '.mod-reviews .item, .pdp-mod-review .item', text: (i) => textOf(i.querySelector('.item-content > .content, .content')), stars: drawnStars }, // Daraz
  {
    item: '[data-hook="review"], [data-hook="cmps-review"]', // Amazon
    text: (i) => textOf(i.querySelector('[data-hook="review-body"], [data-hook="cmps-review-body"]')),
    stars: (i) => starsIn(i.querySelector('[data-hook$="review-star-rating"]')?.textContent),
  },
  {
    item: '.jdgm-rev', // Judge.me, used by many Shopify shops
    text: (i) => tidy(`${textOf(i.querySelector('.jdgm-rev__title'))} ${textOf(i.querySelector('.jdgm-rev__body'))}`),
    stars: (i) => Number(i.querySelector('[data-score]')?.getAttribute('data-score')) || null,
  },
  {
    item: '.commentlist .review, .woocommerce-Reviews .comment', // WooCommerce
    text: (i) => textOf(i.querySelector('.description')),
    stars: (i) => starsIn(i.querySelector('.star-rating')?.getAttribute('aria-label') ?? i.querySelector('.star-rating')?.textContent),
  },
];

/** Reviews in a copied piece of a page, or null when the page isn't one we know. */
export function fromPage(page: ParentNode): Found[] | null {
  for (const shop of shops) {
    const found = [...page.querySelectorAll(shop.item)].map((item) => ({ text: shop.text(item), stars: shop.stars(item) })).filter((review) => review.text);
    if (found.length) return found;
  }
  return null;
}

const DATED = /^\W*\d{1,2}\s+[A-Z][a-z]{2,8}\s+20\d\d\b/; // "22 May 2025 | Color Family:Navy, Size:Int:L"
const REPLY = /^(?:seller|store|shop)\s+(?:repl|response|respond)/i;
const LIKES = /^\W*\d+\s+(?:likes?|comments?)\b/i;
const CHOSEN = /^(?:colou?r family|colou?r|size|variation|storage capacity|bundle|quantity)\s*:.*(?::|,|$)/i;
const NOISE = /^(?:verified purchase|helpful|report(?: abuse)?|read more|show more|share|like|reply|view all|sort:.*|filter:.*|relevance|all stars?|product reviews|\d+(?:\.\d)?\/5|\d+ ratings?|[\d\s.]+|[^\p{L}\p{N}]+|\d+ (?:day|week|month|year)s? ago|yesterday|today)$/iu;

/** The way Daraz looks on a phone, as read from a screenshot: each review starts under its date. */
function fromPhone(lines: string[]): Found[] | null {
  if (lines.filter((line) => DATED.test(line)).length < 1) return null;
  const found: Found[] = [];
  let open: string[] | null = null;
  const close = () => {
    const text = tidy(open?.join(' ') ?? '');
    if (text) found.push({ text, stars: null });
    open = null;
  };
  for (const line of lines) {
    if (DATED.test(line)) {
      close();
      open = [];
    } else if (REPLY.test(line) || LIKES.test(line)) close();
    else if (open && !(open.length === 0 && CHOSEN.test(line))) open.push(line);
  }
  close();
  return found.length ? found : null;
}

/** Daraz on a computer, when only plain text came along: name, review, what they chose, number of likes. */
function fromPlainDaraz(lines: string[]): Found[] | null {
  const signs = lines.filter((line) => /verified purchase$/i.test(line) || CHOSEN.test(line)).length;
  if (signs < 2 || !lines.some((line) => /^\d+$/.test(line))) return null;
  const start = lines.findLastIndex((line) => /^(?:sort|filter|product reviews)/i.test(line));
  const found: Found[] = [];
  let block: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (!/^\d[\d.]*$/.test(line)) {
      block.push(line);
      continue;
    }
    const reply = block.findIndex((l) => REPLY.test(l));
    const text = tidy((reply < 0 ? block : block.slice(0, reply)).slice(1).filter((l) => !CHOSEN.test(l)).join(' ')); // the first line is a name
    if (text) found.push({ text, stars: null });
    block = [];
  }
  return found.length ? found : null;
}

const linesOf = (text: string) => text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean); // prettier-ignore

/** Reviews in text that has the shape of a review page, or null. */
export function fromPageText(text: string): Found[] | null {
  const lines = linesOf(text);
  return fromPhone(lines) ?? fromPlainDaraz(lines);
}

const LEAD = /^([1-5])\s*(?:★|\*|stars?\b)[:.,]?\s*/i;
export const toLine = ({ text, stars }: Found) => (stars ? `${stars}★ ${text}` : text);

/** What is in the box: one review on each line, with its stars in front if they are known. */
export function fromBox(text: string): Found[] {
  const shaped = fromPageText(text);
  if (shaped) return shaped;
  // Reviews of several lines, with an empty line between them
  const blocks = text.split(/\n\s*\n/).map((block) => linesOf(block).filter((line) => !NOISE.test(line)));
  const lines = blocks.filter((block) => block.length > 1).length > 1 && blocks.length > 2 ? blocks.map((block) => block.join(' ')) : blocks.flat();
  return lines
    .filter((line) => !CHOSEN.test(line) || line.length > 90)
    .map((line) => {
      const lead = line.match(LEAD);
      return { text: tidy(lead ? line.slice(lead[0].length) : line), stars: lead ? Number(lead[1]) : null };
    })
    .filter((review) => /\p{L}/u.test(review.text));
}

const key = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** Adds new reviews to those in the box. Screenshots overlap, so the same review, or a cut-off copy of it, goes in once. */
export function join(old: Found[], more: Found[]): { all: Found[]; added: number } {
  const all = [...old];
  let added = 0;
  for (const review of more) {
    const mine = key(review.text);
    if (!mine) continue;
    const same = all.findIndex(({ text }) => {
      const other = key(text);
      return other === mine || (Math.min(mine.length, other.length) > 24 && (other.includes(mine) || mine.includes(other)));
    });
    if (same < 0) {
      all.push(review);
      added++;
    } else if (mine.length > key(all[same].text).length) all[same] = { text: review.text, stars: review.stars ?? all[same].stars };
    else if (all[same].stars === null) all[same] = { ...all[same], stars: review.stars };
  }
  return { all, added };
}
