import { cn } from '@/lib/cn';

interface ProgressProps {
  label: string;
  /** From 0 to 1. Leave out when the length is unknown. */
  value?: number;
  className?: string;
}

/** A thin measured bar. */
export function Progress({ label, value, className }: ProgressProps) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value === undefined ? undefined : Math.round(value * 100)}
      className={cn('h-1 overflow-hidden rounded-full bg-line', className)}
    >
      <div
        style={value === undefined ? undefined : { transform: `scaleX(${value})` }}
        className={cn(
          'h-full rounded-full bg-accent',
          value === undefined ? 'w-1/3 animate-sweep' : 'origin-left transition-transform duration-300 ease-out',
        )}
      />
    </div>
  );
}
