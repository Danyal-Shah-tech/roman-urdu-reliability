import type { Reading } from './decision.ts';

// What someone is working on stays in this browser tab, and is gone when the tab closes.
const BOX = 'teesra:box';
const DECISION = 'teesra:decision';

export interface Fresh {
  name: string;
  reading: Reading;
}

const get = (key: string) => {
  try {
    return sessionStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
};
const set = (key: string, value: string) => {
  try {
    sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false; // full, or switched off
  }
};

export const readBox = () => get(BOX);
export const keepBox = (text: string) => set(BOX, text);
export const keepDecision = (fresh: Fresh) => set(DECISION, JSON.stringify(fresh));
export function readDecision(): Fresh | null {
  try {
    return JSON.parse(get(DECISION)) as Fresh;
  } catch {
    return null;
  }
}
