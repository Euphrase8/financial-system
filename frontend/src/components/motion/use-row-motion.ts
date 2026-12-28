import { useLayoutEffect, useRef, type RefObject } from 'react';

const MAX_ROWS = 100;
const MOVE: KeyframeAnimationOptions = { duration: 260, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };

/**
 * Slides rows to their new place after a sort, insert or removal, and fades new
 * ones in. Rows are already in their final place, so nothing waits for it.
 * Each child needs a `data-row` key.
 */
export function useRowMotion(body: RefObject<HTMLElement | null>, order: string) {
  const places = useRef<Map<string, number> | null>(null);

  useLayoutEffect(() => {
    const rows = [...(body.current?.querySelectorAll<HTMLElement>('[data-row]') ?? [])];
    const before = places.current;
    const now = new Map(rows.map((row) => [row.dataset.row ?? '', row.offsetTop]));
    places.current = now.size > 0 ? now : null;
    if (!before || rows.length > MAX_ROWS || !rows[0]?.animate) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    for (const row of rows) {
      const key = row.dataset.row ?? '';
      const from = before.get(key);
      const distance = from === undefined ? 0 : from - (now.get(key) ?? from);
      if (from === undefined) row.animate([{ opacity: 0 }, { opacity: 1 }], MOVE);
      else if (distance) row.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], MOVE);
    }
  }, [body, order]);
}
