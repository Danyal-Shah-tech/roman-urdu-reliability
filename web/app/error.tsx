'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="plain">
      <h1>Bad light stopped play</h1>
      <p>Something broke on Teesra’s side, not yours.</p>
      <button type="button" className="button" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
