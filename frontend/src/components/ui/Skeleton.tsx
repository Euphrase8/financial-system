import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn';

/** Decorative. Put role="status" with a text label on the region that is loading. */
export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden style={style} className={cn('block h-4 animate-pulse rounded-sm bg-line', className)} />;
}
