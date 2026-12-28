import shirts from '@/data/examples/shirts.json';
import shoes from '@/data/examples/shoes.json';
import watch from '@/data/examples/watch.json';

import type { Reading, Topic } from './decision';

export interface Example {
  name: string;
  title: string;
  reading: Reading;
  /** The review shown for each topic, and what it says in English. */
  picks: Partial<Record<Topic, [index: number, english: string]>>;
  /** English for the reviews in "Good stars, bad news", by index. */
  english: Record<number, string>;
}

// The reviews are real, from a published study. The readings come from the engine, which never learned from these products.
export const examples: Record<string, Example> = {
  shirts: {
    name: 'shirts',
    title: 'Pack of five t-shirts',
    reading: shirts as unknown as Reading,
    picks: {
      size: [32, 'I ordered XL and got L'],
      colour: [115, 'The goods are nice, but they send me yellow instead of white'],
      delivery: [134, 'They sent me two black shirts and the blue one is missing'],
      quality: [29, 'Good quality shirt, thank you Daraz'],
      price: [165, 'Not a bad choice at this price'],
      works: [54, 'Good to wear in hot weather'],
    },
    english: {
      115: 'The goods are nice, but they send me yellow instead of white',
      32: 'I ordered XL and got L',
      94: 'Instead of white, a yellow colour comes',
    },
  },
  watch: {
    name: 'watch',
    title: 'Cheap LED sports watch',
    reading: watch as unknown as Reading,
    picks: {
      delivery: [100, 'I ordered watches, but one came without its lock handle'],
      works: [0, 'It came today and the battery isn’t working'],
      quality: [37, 'Very bad quality, the button for the time isn’t even there'],
      size: [2, 'Because it will be very loose'],
      colour: [47, 'I ordered it in black, but I got a grey one'],
      price: [12, 'This is good, a product at a low price'],
    },
    english: { 54: 'It’s a very nice watch, but it kept me waiting' },
  },
  shoes: {
    name: 'shoes',
    title: 'Shoes that look like leather',
    reading: shoes as unknown as Reading,
    picks: {
      quality: [26, 'No leather at all, very poor material and very bad stitching'],
      size: [40, 'These are not good at all, they fit really badly'],
      price: [20, 'I have used these. The design is good, and the quality is good for the price'],
      delivery: [9, 'It’s a quality product, and the delivery time is good too'],
    },
    english: {},
  },
};
