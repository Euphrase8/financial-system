/** Text that another app shared with this one. The service worker keeps it here for a moment. */
const CACHE = 'shared';
const TEXT = '/shared-text';

/** Gives the text once, then forgets it. */
export async function takeShared(): Promise<string> {
  if (!('caches' in globalThis)) return '';
  const cache = await caches.open(CACHE);
  const kept = await cache.match(TEXT);
  await cache.delete(TEXT);
  return kept ? kept.text() : '';
}

export async function forgetShared(): Promise<void> {
  if ('caches' in globalThis) await caches.delete(CACHE);
}
