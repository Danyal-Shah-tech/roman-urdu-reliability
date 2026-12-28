'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { asText } from '@/lib/decision';

import { useAccount } from './Account';
import type { Shown } from './Decision';
import { Modal } from './Modal';

/** Copies the decision, or hands it to the phone's own share sheet. */
export function Send({ shown, address }: { shown: Shown; address?: string }) {
  const [done, setDone] = useState('');
  async function send() {
    const text = asText(shown.title, shown.reviews, shown.rows, address ?? window.location.origin);
    const phone = matchMedia('(pointer: coarse)').matches;
    if (phone && 'share' in navigator) return navigator.share({ text }).catch(() => null);
    try {
      await navigator.clipboard.writeText(text);
      setDone('Copied');
    } catch {
      setDone('Your browser didn’t allow copying');
    }
    setTimeout(() => setDone(''), 2500);
  }
  return (
    <button type="button" className="button button-plain" onClick={() => void send()}>
      <span aria-live="polite">{done || 'Copy as a message'}</span>
    </button>
  );
}

/** Under a fresh decision: give it a name and save it, send it, or go back for more reviews. */
export function FreshActions({ shown }: { shown: Shown }) {
  const { available, signedIn, ask } = useAccount();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = String(new FormData(event.currentTarget).get('title')).trim();
    setProblem('');
    if (!signedIn && !(await ask('Make a free account to save this decision and see it on any device.'))) return;
    setBusy(true);
    try {
      const response = await fetch('/api/saved', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, line: shown.line, reviews: shown.reviews }),
      });
      const answer = await response.json();
      if (response.ok) return router.push(`/saved/${answer.id}`);
      setProblem(answer.message);
    } catch {
      setProblem('It couldn’t be saved. Check your connection and try again.');
    }
    setBusy(false);
  }

  return (
    <div className="actions-row">
      {available && (
        <form className="save" onSubmit={save}>
          <label>
            Save this decision as
            <input name="title" required maxLength={80} placeholder="Blue kurta, second shop" autoComplete="off" />
          </label>
          <button type="submit" className="button" disabled={busy}>
            {busy ? 'Saving' : 'Save'}
          </button>
        </form>
      )}
      <Send shown={shown} />
      <Link className="button button-plain" href="/#paste">
        Add more reviews
      </Link>
      <p className="problem" role="alert">
        {problem}
      </p>
    </div>
  );
}

/** Under a saved decision: a public link that can be switched off, and delete. */
export function SavedActions({ id, link: first, shown }: { id: string; link: string | null; shown: Shown }) {
  const [link, setLink] = useState(first);
  const [problem, setProblem] = useState('');
  const [copied, setCopied] = useState(false);
  const [sure, setSure] = useState(false);
  const router = useRouter();
  const address = link && typeof window !== 'undefined' ? `${window.location.origin}/s/${link}` : undefined;

  async function turn(on: boolean) {
    setProblem('');
    const response = await fetch(`/api/saved/${id}/link`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on }) }).catch(() => null);
    if (!response?.ok) return setProblem('The link couldn’t be changed. Try again in a minute.');
    setLink((await response.json()).link);
  }
  async function copy() {
    if (address) await navigator.clipboard.writeText(address).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }
  async function remove() {
    const response = await fetch(`/api/saved/${id}`, { method: 'DELETE' }).catch(() => null);
    if (response?.ok || response?.status === 404) {
      router.push('/saved');
      router.refresh();
    } else setProblem('It couldn’t be deleted. Try again in a minute.');
  }

  return (
    <div className="actions-row">
      {link ? (
        <div className="link-box">
          <label>
            Anyone with this link can see it
            <input readOnly value={address ?? ''} onFocus={(event) => event.target.select()} suppressHydrationWarning />
          </label>
          <button type="button" className="button" onClick={() => void copy()}>
            <span aria-live="polite">{copied ? 'Copied' : 'Copy link'}</span>
          </button>
          <button type="button" className="button button-plain" onClick={() => void turn(false)}>
            Switch the link off
          </button>
        </div>
      ) : (
        <button type="button" className="button" onClick={() => void turn(true)}>
          Share with a link
        </button>
      )}
      <Send shown={shown} address={address} />
      <button type="button" className="button button-plain" onClick={() => setSure(true)}>
        Delete
      </button>
      <p className="problem" role="alert">
        {problem}
      </p>
      <Modal open={sure} onClose={() => setSure(false)} label="Delete this decision">
        <div className="trouble">
          <h2>Delete this decision?</h2>
          <p>
            <bdi>{shown.title}</bdi> and its reviews will be gone for good{link ? ', and the link will stop working' : ''}.
          </p>
          <div className="modal-row">
            <button type="button" className="button" onClick={() => void remove()}>
              Delete it
            </button>
            <button type="button" className="button button-plain" onClick={() => setSure(false)}>
              Keep it
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
