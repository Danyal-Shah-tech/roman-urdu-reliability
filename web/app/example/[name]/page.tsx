import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ExampleDecision } from '@/components/ExampleDecision';
import { headline, rowsOf, summary, USUAL_LINE } from '@/lib/decision';
import { examples } from '@/lib/examples';

interface Props {
  params: Promise<{ name: string }>;
}
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(examples).map((name) => ({ name }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const example = examples[(await params).name];
  if (!example) return {};
  const rows = rowsOf(example.reading.reviews, USUAL_LINE);
  return { title: `${example.title}: ${headline(rows)}`, description: summary(example.reading.reviews, rows) };
}

export default async function ExamplePage({ params }: Props) {
  const { name } = await params;
  const example = examples[name];
  if (!example) notFound();
  const others = Object.values(examples).filter((other) => other.name !== name);
  return (
    <>
      <ExampleDecision name={name} />
      <section className="wrap next" aria-labelledby="next">
        <h2 id="next">Now try your own</h2>
        <p>
          <Link className="button" href="/#paste">
            Put reviews in
          </Link>
          {others.map((other) => (
            <Link key={other.name} href={`/example/${other.name}`}>
              {other.title}
            </Link>
          ))}
        </p>
      </section>
    </>
  );
}
