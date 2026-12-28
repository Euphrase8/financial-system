import { useEffect } from 'react';
import { haptic } from '@/lib/haptic';
import { SuccessCheck } from './SuccessCheck';

/** How long it stays before the next screen. The tick is drawn by then. */
export const MOMENT_MS = 850;

/** Covers what led to it: a ring spreads, a tick is drawn, the result is named. */
export function SuccessMoment({ title, children }: { title: string; children?: string }) {
  useEffect(() => haptic.success(), []);
  return (
    <div role="status" className="absolute inset-0 z-10 grid animate-fade-in place-content-center justify-items-center gap-6 bg-surface px-6 text-center">
      <span className="relative grid size-24 place-items-center">
        <span aria-hidden className="absolute inset-0 animate-spread rounded-full bg-success/25 motion-reduce:hidden" />
        <span aria-hidden className="absolute inset-0 animate-spread rounded-full bg-success/15 [animation-delay:140ms] motion-reduce:hidden" />
        <SuccessCheck size={96} />
      </span>
      <div className="animate-step [animation-delay:180ms]">
        <p className="text-2xl font-semibold tracking-tight">{title}</p>
        {children && <p className="mt-1.5 text-[15px] text-muted">{children}</p>}
      </div>
    </div>
  );
}

export const moment = () => new Promise<void>((resolve) => setTimeout(resolve, MOMENT_MS));
