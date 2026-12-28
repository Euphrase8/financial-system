import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import EmptyIllustration, { type EmptyArt } from './EmptyIllustration';

interface EmptyStateProps {
  title: string;
  /** Which flat illustration marks the empty area. */
  art?: EmptyArt;
  description?: ReactNode;
  action?: ReactNode;
  /** Denser padding and a smaller illustration, for cards and panels. */
  compact?: boolean;
}

export function EmptyState({ title, art = 'generic', description, action, compact = false }: EmptyStateProps) {
  return (
    <div className={cn('flex w-full flex-col items-center justify-center gap-2 px-4 text-center', compact ? 'py-6' : 'py-12')}>
      <EmptyIllustration name={art} className={compact ? 'is-sm' : ''} />
      <p className="max-w-[60ch] text-sm font-medium text-ink">{title}</p>
      {description && <p className="max-w-[60ch] text-xs text-muted">{description}</p>}
      {action && <div className="mt-1 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
      <p>{message}</p>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </div>
  );
}

/** First load of a region. Shape it like the content that will replace it. */
export function LoadingState({ label = 'Loading', rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div role="status" className="grid gap-3 p-6">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-6 w-1/2" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className={i % 2 ? 'w-4/5' : undefined} />
      ))}
    </div>
  );
}
