import type { Metadata } from 'next';

import { Fresh } from '@/components/Fresh';

export const metadata: Metadata = { title: 'The decision', robots: { index: false } };

export default function DecisionPage() {
  return <Fresh />;
}
