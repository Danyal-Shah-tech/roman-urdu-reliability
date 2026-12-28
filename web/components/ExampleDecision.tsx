'use client';

import { examples } from '@/lib/examples';

import { Send } from './Actions';
import { Decision } from './Decision';

export function ExampleDecision({ name }: { name: string }) {
  const { title, reading, picks, english } = examples[name];
  return (
    <Decision
      title={title}
      reading={reading}
      play
      picks={picks}
      english={english}
      actions={(shown) => (
        <div className="actions-row">
          <Send shown={shown} />
        </div>
      )}
      note={
        <>
          Real Daraz reviews from 2016 to 2020, collected for <a href="https://doi.org/10.7717/peerj-cs.472">a study of fake reviewers</a>. Teesra never learned from this product.
        </>
      }
    />
  );
}
