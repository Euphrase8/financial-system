import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** A wide image or product view that opens to full width as it scrolls in. */
export function ScrollImage({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('scroll-open overflow-hidden rounded-2xl', className)}>{children}</div>;
}
