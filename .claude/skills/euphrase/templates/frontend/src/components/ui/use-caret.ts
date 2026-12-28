import { useLayoutEffect, useState, type RefObject } from 'react';

/**
 * Keeps the typing position when a field adds its own separators. Counts the
 * characters that matter before the caret, then finds the same place again.
 */
export function useCaret(input: RefObject<HTMLInputElement | null>, matters: RegExp) {
  const [mark, setMark] = useState<{ count: number }>();

  useLayoutEffect(() => {
    const field = input.current;
    if (!mark || !field || document.activeElement !== field) return;
    let at = 0;
    for (let seen = 0; at < field.value.length && seen < mark.count; at++) {
      if (matters.test(field.value[at] ?? '')) seen++;
    }
    field.setSelectionRange(at, at);
  }, [input, mark, matters]);

  return (before: string) => setMark({ count: [...before].filter((one) => matters.test(one)).length });
}
