import { cn } from '@/lib/cn';

/** Draws a ring, then a tick. Pair it with text that states the result. */
export function SuccessCheck({ size = 72, className }: { size?: number; className?: string }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 72 72"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('text-success', className)}
    >
      <circle
        cx="36"
        cy="36"
        r="33"
        pathLength={1}
        strokeDasharray={1}
        transform="rotate(-90 36 36)"
        className="animate-draw"
      />
      <path
        d="M23 37.5l9 9 18-20"
        pathLength={1}
        strokeDasharray={1}
        className="animate-draw [animation-delay:300ms]"
      />
    </svg>
  );
}
