import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';

import { AccountProvider } from '@/components/Account';
import { Frame } from '@/components/Frame';
import { accountsReady } from '@/lib/server/db';
import { siteUrl } from '@/lib/site';

import './globals.css';

const body = localFont({ src: '../node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2', variable: '--body', weight: '100 900' });
const loud = localFont({ src: '../node_modules/@fontsource/dela-gothic-one/files/dela-gothic-one-latin-400-normal.woff2', variable: '--loud', weight: '400' });

const description = 'Paste a product’s reviews in Roman Urdu or English. Teesra reads every one and tells you what buyers complain about: size, quality, colour, price or delivery.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: 'Teesra: review the reviews before you buy', template: '%s | Teesra' },
  description,
  openGraph: { title: 'Review the reviews', description, siteName: 'Teesra', type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#1557e6' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${loud.variable}`}>
      <body>
        <AccountProvider available={accountsReady}>
          <Frame>{children}</Frame>
        </AccountProvider>
      </body>
    </html>
  );
}
