'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { authClient } from '@/lib/account-client';

import { Modal } from './Modal';

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const router = useRouter();

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password'));
    const { error } = await authClient.deleteUser({ password });
    if (error) return setProblem(error.status === 429 ? 'Too many tries. Wait a minute, then try again.' : "That password isn't right.");
    setOpen(false);
    router.push('/');
    router.refresh();
  }

  return (
    <div className="leave small">
      <button type="button" className="as-link" onClick={() => setOpen(true)}>
        Delete my account
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label="Delete my account">
        <form className="sign-in" onSubmit={remove}>
          <h2>Delete your account?</h2>
          <p>Your account and every decision you saved will be gone for good. Links you shared will stop working.</p>
          <label>
            Your password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <p className="problem" role="alert">
            {problem}
          </p>
          <button type="submit" className="button">
            Delete my account
          </button>
        </form>
      </Modal>
    </div>
  );
}
