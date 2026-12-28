import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { SavedView } from '@/components/SavedView';
import { SignInHere } from '@/components/SignInHere';
import { currentUser } from '@/lib/server/auth';
import { openSaved } from '@/lib/server/saved';

export const metadata: Metadata = { title: 'Saved decision', robots: { index: false } };

export default async function SavedOne({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return <SignInHere title="Saved decision" text="Sign in to open the decisions you saved." />;
  const saved = await openSaved(user.id, (await params).id);
  if (!saved) notFound();
  return <SavedView {...saved} />;
}
