import { cn } from '@/lib/cn';

interface BrandMarkProps {
  /** The line and its arrow are drawn, once. */
  draw?: boolean;
  /** On the dark brand panel, whatever the theme. */
  onDark?: boolean;
  className?: string;
}

/** Money that rises over its ground line. It has no background. `scripts/icons.mjs` has the same drawing for files. */
export function BrandMark({ draw = false, onDark = false, className }: BrandMarkProps) {
  const drawn = draw && { pathLength: 1, strokeDasharray: 1 };
  return (
    <svg aria-hidden viewBox="108 104 304 304" fill="none" strokeWidth={40} strokeLinecap="round" strokeLinejoin="round" className={cn('shrink-0', className)}>
      <path d="M136 376h240" stroke="currentColor" strokeOpacity={0.35} />
      <g className={onDark ? 'stroke-[#4ade80]' : 'stroke-accent'}>
        <path d="M136 296l80-72 56 48 104-128" {...drawn} className={cn(draw && 'animate-trace')} />
        <path d="M304 136h80v80" {...drawn} className={cn(draw && 'animate-draw [animation-delay:350ms]')} />
      </g>
    </svg>
  );
}
