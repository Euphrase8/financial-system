import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark' | 'system';

const KEY = 'theme';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

let theme: Theme = 'system';

function apply() {
  const dark = theme === 'dark' || (theme === 'system' && media().matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

/** Call before React renders, so the first paint already has the right colors. */
export function startTheme() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark') theme = saved;
  } catch {
    // Storage can be blocked. The device's own theme is used.
  }
  apply();
  media().addEventListener('change', apply);
}

export function setTheme(next: Theme) {
  theme = next;
  apply();
  listeners.forEach((listener) => listener());
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // The choice then lasts for this visit.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useTheme = (): Theme => useSyncExternalStore(subscribe, () => theme);
