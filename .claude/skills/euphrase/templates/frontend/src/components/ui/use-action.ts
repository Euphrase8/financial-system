import { useCallback, useEffect, useRef, useState } from 'react';
import type { ButtonState } from './Button';

interface Options {
  onError?: (error: unknown) => void;
  /** Runs after the success state has been seen. */
  onDone?: () => void;
  /** How long success and error stay on the button. */
  holdMs?: number;
}

/** Runs one async action at a time and reports it as a button state. */
export function useAction(action: () => Promise<unknown>, { onError, onDone, holdMs = 1400 }: Options = {}) {
  const [state, setState] = useState<ButtonState>('idle');
  const running = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setState('loading');
    let done = false;
    try {
      await action();
      done = true;
      setState('success');
    } catch (error) {
      setState('error');
      onError?.(error);
    }
    timer.current = setTimeout(() => {
      running.current = false;
      setState('idle');
      if (done) onDone?.();
    }, holdMs);
  }, [action, onError, onDone, holdMs]);

  return { state, run };
}
