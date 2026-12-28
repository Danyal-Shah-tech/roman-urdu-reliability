import Link from 'next/link';
import type { ReactNode } from 'react';

import { PORTFOLIO, REPO } from '@/lib/site';

import { AccountLinks } from './Account';
import { Logo } from './Logo';

export function Frame({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="top">
        <Link href="/" className="brand" aria-label="Teesra, front page">
          <Logo />
        </Link>
        <nav aria-label="Site">
          <Link href="/how">How it decides</Link>
          <AccountLinks />
        </nav>
      </header>
      {children}
      <footer className="bottom">
        <div className="wrap">
          <p>
            <strong lang="ur-Latn">Teesra</strong> is Urdu for “the third”, as in the third umpire. Made by <a href={PORTFOLIO}>Danyal Shah</a>, a software engineer in Islamabad.{' '}
            <a href={REPO}>Read the code</a>.
          </p>
          <p>
            It learned from <a href="https://doi.org/10.7717/peerj-cs.472">Daraz reviews collected by Hussain and others</a>, the{' '}
            <a href="https://doi.org/10.24432/C58325">Roman Urdu Data Set by Zareen Sharf</a> (both CC BY 4.0) and{' '}
            <a href="https://www.kaggle.com/datasets/nicapotato/womens-ecommerce-clothing-reviews">English clothing reviews</a> (public domain). Teesra isn’t connected to Daraz.
          </p>
        </div>
      </footer>
    </>
  );
}
