'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ClipboardEvent, type FormEvent } from 'react';

import type { Reading } from '@/lib/decision';
import { fromBox, fromPage, fromPageText, join, toLine, type Found } from '@/lib/paste';
import { keepBox, keepDecision, readBox } from '@/lib/session';

const MOST = 500;
const count = (n: number) => `${n} ${n === 1 ? 'review' : 'reviews'}`;

/** The white card on the pitch: put reviews in, ask for the decision. */
export function Ask() {
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState<'reading' | 'deciding' | null>(null);
  const files = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();
  const id = useId();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage only exists in the browser
    setText(readBox());
    void fetch('/api/decide').catch(() => null); // wakes the engine while someone is still copying
  }, []);

  const put = (next: string) => {
    setText(next);
    setProblem('');
    keepBox(next);
  };

  function add(more: Found[], where: string) {
    const { all, added } = join(fromBox(text), more);
    put(all.map(toLine).join('\n'));
    const starred = more.filter((review) => review.stars).length;
    const again = more.length - added;
    setNote(
      `${added ? `Added ${count(added)}${starred === more.length ? ' with their stars' : ''}.` : ''} ${again > 0 ? `${again === 1 ? 'One was' : `${again} were`} already here.` : ''} ${where}`
        .replace(/\s+/g, ' ')
        .trim(),
    );
    box.current?.focus();
  }

  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const html = event.clipboardData.getData('text/html');
    const plain = event.clipboardData.getData('text/plain');
    const found = (html && fromPage(new DOMParser().parseFromString(html, 'text/html'))) || fromPageText(plain);
    if (!found) return setNote(''); // ordinary text goes in as it is
    event.preventDefault();
    add(found, 'Names were left out. Go to the next page of reviews, copy, and paste here again.');
  }

  async function open(list: FileList | null) {
    if (!list?.length) return;
    const all = [...list];
    const pictures = all.filter((file) => file.type.startsWith('image/')).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
    const tables = all.filter((file) => !file.type.startsWith('image/'));
    setBusy('reading');
    setProblem('');
    try {
      const found: Found[] = [];
      for (const file of tables) {
        const { fromTable } = await import('@/lib/table');
        found.push(...fromTable(await file.text()));
      }
      if (pictures.length) {
        const { fromScreenshots } = await import('@/lib/screenshots');
        setNote('Getting the screenshot reader. The first time it’s about 5 MB.');
        found.push(...(await fromScreenshots(pictures, (done) => setNote(`Reading screenshot ${done + 1} of ${pictures.length}.`))));
      }
      if (found.length) add(found, pictures.length ? 'The pictures never left your device.' : '');
      else {
        setNote('');
        setProblem(pictures.length ? 'No reviews could be read in that. Take the screenshot on the page that lists the reviews.' : 'No reviews were found in that file. It needs a column with the reviews in it.');
      }
    } catch {
      setNote('');
      setProblem('That file couldn’t be opened. Try a screenshot, or a CSV file.');
    } finally {
      setBusy(null);
      if (files.current) files.current.value = '';
    }
  }

  async function ask(event: FormEvent) {
    event.preventDefault();
    const reviews = fromBox(text);
    if (!reviews.length) {
      setProblem('Put some reviews in first, or try a real one below.');
      return box.current?.focus();
    }
    setBusy('deciding');
    setProblem('');
    try {
      const body = JSON.stringify({ reviews: reviews.slice(0, MOST).map((review) => ({ text: review.text.slice(0, 3000), ...(review.stars && { stars: review.stars }) })) });
      const response = await fetch('/api/decide', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      const answer = await response.json();
      if (!response.ok) throw new Error(answer.message);
      const reading = answer as Reading;
      if (!reading.reviews.length) {
        setProblem(reading.skipped.urdu ? 'Those are in Urdu script. Teesra reads Roman Urdu and English.' : 'There was nothing in there to read.');
      } else if (keepDecision({ name: '', reading })) {
        return router.push('/decision');
      } else setProblem('Your browser won’t let this page remember anything, so the decision can’t be shown. Try a normal window.');
    } catch (error) {
      setProblem((error instanceof Error && !(error instanceof SyntaxError) && !(error instanceof TypeError) && error.message) || 'The umpire didn’t answer. Check your connection and try again.');
    }
    setBusy(null);
  }

  const ready = fromBox(text).length;
  return (
    <form className="ask" id="paste" onSubmit={ask} aria-label="Reviews">
      <label htmlFor={`${id}-box`}>Copy the reviews from a product page and paste them here</label>
      <textarea
        id={`${id}-box`}
        ref={box}
        value={text}
        onChange={(event) => put(event.target.value)}
        onPaste={paste}
        rows={4}
        spellCheck={false}
        placeholder={'may ny xil mangwaya tha aur mujhy l mila hai\nsamaan acha hai lekin safaid ki jagah peela aya'}
        aria-describedby={`${id}-note`}
      />
      <p className="ask-note" id={`${id}-note`} role="status">
        {note || (ready ? `${count(ready)} ready.` : 'One review on each line.')}
      </p>
      <p className="problem" role="alert">
        {problem}
      </p>
      <div className="ask-row">
        <button type="submit" className="button" disabled={busy !== null}>
          {busy === 'deciding' ? 'Reading them' : 'Ask for the review'}
        </button>
        <button type="button" className="button button-plain" disabled={busy !== null} onClick={() => files.current?.click()}>
          {busy === 'reading' ? 'Opening' : 'Add screenshots'}
        </button>
        {text && !busy && (
          <button
            type="button"
            className="as-link"
            onClick={() => {
              put('');
              setNote('');
              box.current?.focus();
            }}
          >
            Clear
          </button>
        )}
        <input ref={files} type="file" className="unseen" multiple accept="image/*,.csv,.tsv,.txt" aria-label="Screenshots or a CSV file" tabIndex={-1} onChange={(event) => void open(event.target.files)} />
      </div>
    </form>
  );
}
