import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="plain">
      <h1>No ball</h1>
      <p>There’s nothing at this address. If someone sent you a link to a decision, they may have switched it off.</p>
      <Link className="button" href="/">
        Go to the front page
      </Link>
    </main>
  );
}
