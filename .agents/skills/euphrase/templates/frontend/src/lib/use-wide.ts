import { useSyncExternalStore } from 'react';

const query = '(min-width: 40rem)';

function subscribe(onChange: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

/** True from the `sm` width up. Prefer CSS breakpoints; use this only when behavior changes. */
export function useWide(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}
