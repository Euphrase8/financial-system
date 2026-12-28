import { useSyncExternalStore } from 'react';

/** Chrome, Edge and Samsung Internet fire this when the app can be installed with one tap. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type Device = 'ios' | 'android' | 'desktop';

let promptEvent: InstallPromptEvent | undefined;
let installed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

/** Call before React renders. The browser fires the event once, often before the first paint. */
export function listenForInstall() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    promptEvent = event as InstallPromptEvent;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = undefined;
    installed = true;
    changed();
  });
}

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // The app works without it; only offline opening is lost.
    });
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Opens the system's own install window. Resolves to false when the person cancels. */
async function install(): Promise<boolean> {
  const event = promptEvent;
  if (!event) return false;
  await event.prompt();
  const { outcome } = await event.userChoice;
  // One event can be used once. The browser sends a new one if it allows another try.
  promptEvent = undefined;
  changed();
  return outcome === 'accepted';
}

export function useInstall() {
  const canPrompt = useSyncExternalStore(subscribe, () => promptEvent !== undefined);
  const isInstalled = useSyncExternalStore(subscribe, () => installed);
  return { canPrompt, isInstalled, install };
}

export function isStandalone(): boolean {
  const apple = 'standalone' in navigator && navigator.standalone === true;
  return apple || window.matchMedia('(display-mode: standalone)').matches;
}

export function deviceFor(agent: string, touchPoints: number): Device {
  // An iPad reports itself as a Mac, but no Mac has a touch screen.
  if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touchPoints > 1)) return 'ios';
  return /Android/.test(agent) ? 'android' : 'desktop';
}

/** Browsers inside other apps cannot add anything to the home screen. */
export const isInAppBrowser = (agent: string) => /FBAN|FBAV|Instagram|WhatsApp|TikTok|musical_ly|Line\/|; wv\)/.test(agent);
