import type { Found } from './paste.ts';
import { fromPageText } from './paste.ts';

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The reviews in screenshots, read in this browser. The pictures aren't sent anywhere. */
export async function fromScreenshots(files: File[], progress: (done: number) => void): Promise<Found[]> {
  const { createWorker, PSM } = await import('tesseract.js');
  // Its own word list is switched off, so it doesn't "correct" Roman Urdu into English.
  const reader = await createWorker('eng', 1, { workerPath: '/reader/worker.min.js', corePath: '/reader', langPath: '/reader', workerBlobURL: false }, { load_system_dawg: '0', load_freq_dawg: '0' });
  const found: Found[] = [];
  try {
    await reader.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    for (const [i, file] of files.entries()) {
      progress(i);
      const picture = await toCanvas(file);
      const { data } = await reader.recognize(picture, {}, { text: true, blocks: true });
      const lines = (data.blocks ?? []).flatMap((block) => block.paragraphs.flatMap((p) => p.lines.map((line) => ({ text: line.text.trim(), box: line.bbox })))).filter((line) => line.text);
      const reviews = fromPageText(lines.map((line) => line.text).join('\n'));
      if (reviews) found.push(...withStars(reviews, lines, picture));
      else found.push(...lines.filter((line) => line.text.split(' ').length > 3).map((line) => ({ text: line.text, stars: null })));
    }
  } finally {
    await reader.terminate();
  }
  return found;
}

async function toCanvas(file: File): Promise<HTMLCanvasElement> {
  const picture = await createImageBitmap(file);
  const canvas = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height });
  canvas.getContext('2d', { willReadFrequently: true })?.drawImage(picture, 0, 0);
  picture.close();
  return canvas;
}

const DATED = /^\W*\d{1,2}\s+[A-Z][a-z]{2,8}\s+20\d\d\b/;

/** Stars aren't letters, so they are counted by colour in the strip above each date. */
function withStars(reviews: Found[], lines: { text: string; box: Box }[], picture: HTMLCanvasElement): Found[] {
  const dates = lines.filter((line) => DATED.test(line.text));
  if (dates.length < reviews.length) return reviews;
  const pen = picture.getContext('2d');
  // A date without words under it gives no review, so match from the end, where that can't have happened.
  const its = dates.length === reviews.length ? dates : null;
  return its && pen ? reviews.map((review, i) => ({ ...review, stars: yellowStars(pen, its[i].box, picture.width) })) : reviews;
}

function yellowStars(pen: CanvasRenderingContext2D, { y0, y1 }: Box, width: number): number | null {
  const tall = y1 - y0;
  const top = Math.max(0, Math.round(y0 - tall * 2.2));
  const height = Math.round(y0 - tall * 0.1) - top;
  if (height < 4) return null;
  const { data } = pen.getImageData(0, top, width, height);
  const lit: number[] = [];
  for (let x = 0; x < width; x++) {
    let yellow = 0;
    for (let y = 0; y < height; y++) {
      const at = (y * width + x) * 4;
      if (data[at] > 225 && data[at + 1] > 150 && data[at + 1] < 225 && data[at + 2] < 120) yellow++;
    }
    if (yellow > 1) lit.push(x);
  }
  // Columns of yellow with a gap between them are separate stars.
  let stars = 0;
  let from = lit[0];
  for (let i = 0; i < lit.length; i++) {
    if (i + 1 < lit.length && lit[i + 1] - lit[i] <= 2) continue;
    if (lit[i] - from > tall * 0.25) stars++;
    from = lit[i + 1];
  }
  return stars >= 1 && stars <= 5 ? stars : null;
}
