import { useSyncExternalStore } from 'react';

const KEY = 'hide-amounts';
const listeners = new Set<() => void>();

let hidden = read();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === 'yes';
  } catch {
    return false;
  }
}

/** Every amount is written by `moneyText`, which asks here. */
export const amountsHidden = () => hidden;

export function setAmountsHidden(next: boolean) {
  hidden = next;
  listeners.forEach((listener) => listener());
  try {
    localStorage.setItem(KEY, next ? 'yes' : 'no');
  } catch {
    // The choice then lasts for this visit.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useAmountsHidden = () => useSyncExternalStore(subscribe, amountsHidden);
