import { useSyncExternalStore } from 'react';

/** Asks for the fingerprint or face when the app opens on this device. Sign-out removes the choice. */
const KEY = 'lock';
export const AWAY_MS = 5 * 60_000;

const listeners = new Set<() => void>();
let on = false;
let locked = false;

function tell() {
  listeners.forEach((listener) => listener());
}

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
}

/** Call before React renders, so nothing shows before the lock does. */
export function startLock() {
  on = locked = read();
  let left = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') left = Date.now();
    else if (on && read() && left > 0 && Date.now() - left >= AWAY_MS) {
      locked = true;
      tell();
    }
  });
}

export function setLock(next: boolean) {
  on = next;
  try {
    if (next) localStorage.setItem(KEY, 'on');
    else localStorage.removeItem(KEY);
  } catch {
    // Without storage the choice lasts for this visit.
  }
  tell();
}

/** After the check, after a sign-in, and after a sign-out. */
export function unlock() {
  locked = false;
  on = on && read();
  tell();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useLocked = (): boolean => useSyncExternalStore(subscribe, () => locked);
export const useLockOn = (): boolean => useSyncExternalStore(subscribe, () => on);
