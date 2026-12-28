import type { Found } from './paste.ts';

/** Rows of a CSV or TSV file, quotes and line breaks inside them included. */
export function cells(text: string): string[][] {
  const first = text.slice(0, text.search(/\r?\n/) + 1 || undefined);
  const between = ['\t', ';', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') cell += text[++i];
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === between) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      rows.push([...row, cell]);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((c) => c.trim()));
}

const WORDS = /^(?:.*\b)?(?:reviews?|comments?|text|body|content|feedback|message)\b/i;
const STARS = /(?:^|\b|_)(?:stars?|ratings?|score)\b/i;

/** The reviews in a spreadsheet: the column with the words, and the one with the stars if there is one. */
export function fromTable(text: string): Found[] {
  const rows = cells(text.replace(/^\uFEFF/, ''));
  if (!rows.length) return [];
  const [head] = rows;
  const long = (column: number) => rows.slice(1, 40).reduce((sum, row) => sum + (row[column]?.length ?? 0), 0);
  const named = head.map((name, i) => ({ name, i })).filter(({ name }) => WORDS.test(name.trim()) && name.length < 40);
  const hasHead = named.length > 0;
  const words = (hasHead ? named : head.map((name, i) => ({ name, i }))).sort((a, b) => long(b.i) - long(a.i))[0].i;
  const stars = hasHead ? head.findIndex((name, i) => i !== words && STARS.test(name.trim())) : -1;
  return rows.slice(hasHead ? 1 : 0).flatMap((row) => {
    const said = (row[words] ?? '').replace(/\s+/g, ' ').trim();
    const given = Math.round(Number(row[stars]));
    return /\p{L}/u.test(said) ? [{ text: said, stars: given >= 1 && given <= 5 ? given : null }] : [];
  });
}
