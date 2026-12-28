'use client';

import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();

function subscribe(changed: () => void) {
  listeners.add(changed);
  window.addEventListener('storage', changed);
  return () => {
    listeners.delete(changed);
    window.removeEventListener('storage', changed);
  };
}

const read = (key: string): string => {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return ''; // private windows can refuse
  }
};

/** A short text remembered in this browser only, such as which cartridges have been tried. */
export function useRemembered(key: string): [string, (value: string) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => '',
  );
  const change = (next: string) => {
    try {
      localStorage.setItem(key, next);
    } catch {
      return;
    }
    listeners.forEach((changed) => changed());
  };
  return [value, change];
}
