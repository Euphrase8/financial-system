import { useCallback, useState } from 'react';

/** State that survives a reload on this device. For choices only, never for business data. */
export function useStored<T>(key: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? initial : (JSON.parse(saved) as T);
    } catch {
      return initial;
    }
  });
  const store = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Storage can be blocked or full. The choice then lasts for this visit.
      }
    },
    [key],
  );
  return [value, store];
}
