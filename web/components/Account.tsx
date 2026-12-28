'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, use, useRef, useState, type FormEvent, type ReactNode } from 'react';

import { authClient } from '@/lib/account-client';

import { Modal } from './Modal';

interface Account {
  /** False when this copy of Teesra has no database. */
  available: boolean;
  signedIn: boolean;
  /** Opens the sign-in form. Resolves to true once someone is signed in, false if they close it. */
  ask: (reason?: string) => Promise<boolean>;
}

const Context = createContext<Account>({ available: false, signedIn: false, ask: async () => false });
export const useAccount = () => use(Context);

export function AccountProvider({ available, children }: { available: boolean; children: ReactNode }) {
  return available ? <WithAccounts>{children}</WithAccounts> : children;
}

function WithAccounts({ children }: { children: ReactNode }) {
  const { data } = authClient.useSession();
  const [asking, setAsking] = useState<{ reason?: string } | null>(null);
  const answer = useRef<(signedIn: boolean) => void>(null);

  const finish = (signedIn: boolean) => {
    setAsking(null);
    answer.current?.(signedIn);
    answer.current = null;
  };
  const ask = (reason?: string) => {
    setAsking({ reason });
    return new Promise<boolean>((resolve) => {
      answer.current = resolve;
    });
  };

  return (
    <Context value={{ available: true, signedIn: Boolean(data), ask }}>
      {children}
      <Modal open={asking !== null} onClose={() => finish(false)} label="Your account">
        <SignIn reason={asking?.reason} onDone={() => finish(true)} />
      </Modal>
    </Context>
  );
}

const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match.",
  USER_ALREADY_EXISTS: 'There is already an account with this email. Sign in instead.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'There is already an account with this email. Sign in instead.',
  INVALID_EMAIL: 'Check the email address.',
  PASSWORD_TOO_SHORT: 'Use at least 10 characters.',
  PASSWORD_TOO_LONG: 'That password is too long.',
};

function SignIn({ reason, onDone }: { reason?: string; onDone: () => void }) {
  const [creating, setCreating] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));
    setBusy(true);
    setProblem(null);
    const { error } = creating ? await authClient.signUp.email({ email, password, name: email.split('@')[0] }) : await authClient.signIn.email({ email, password });
    setBusy(false);
    if (!error) return onDone();
    setProblem(error.status === 429 ? 'Too many tries. Wait a minute, then try again.' : (messages[error.code ?? ''] ?? "That didn't work. Try again in a minute."));
  }

  return (
    <form className="sign-in" onSubmit={submit}>
      <h2>{creating ? 'Create your account' : 'Welcome back'}</h2>
      <p>{reason ?? 'An account is only for saving decisions, so you have them on any device.'}</p>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete={creating ? 'new-password' : 'current-password'}
          minLength={creating ? 10 : undefined}
          required
          aria-describedby="password-help"
        />
      </label>
      {creating && (
        <p id="password-help" className="small">
          At least 10 characters. Keep it somewhere safe: Teesra can&rsquo;t send a reset email.
        </p>
      )}
      <p className="problem" role="alert">
        {problem}
      </p>
      <button type="submit" className="button" disabled={busy}>
        {busy ? 'One moment' : creating ? 'Create account' : 'Sign in'}
      </button>
      <p className="small">
        {creating ? 'Already have an account?' : 'New here?'}{' '}
        <button
          type="button"
          className="as-link"
          onClick={() => {
            setCreating(!creating);
            setProblem(null);
          }}
        >
          {creating ? 'Sign in' : 'Create an account'}
        </button>
      </p>
    </form>
  );
}

/** The right end of the header. */
export function AccountLinks() {
  const { available, signedIn, ask } = useAccount();
  const router = useRouter();
  if (!available) return null;
  return signedIn ? (
    <Link href="/saved">Saved</Link>
  ) : (
    <button type="button" onClick={() => ask().then((done) => done && router.push('/saved'))}>
      Sign in
    </button>
  );
}

export function SignOut() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="as-link"
      onClick={async () => {
        await authClient.signOut();
        router.push('/');
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
