import { useCallback, useSyncExternalStore } from 'react';

function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

/** True from the `sm` width up. Prefer CSS breakpoints; use this only when behavior changes. */
export const useWide = (): boolean => useMedia('(min-width: 40rem)');

/** True from the `lg` width up, where the sidebar replaces the floating bar. */
export const useDesk = (): boolean => useMedia('(min-width: 64rem)');
