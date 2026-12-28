import { cn } from '@/lib/cn';

/** What is left on each day of a month, as shares of the scene: spending steps down, income lifts it. */
const days = [
  74, 70, 69, 61, 59, 58, 52, 50, 43, 42, 40, 36, 35, 30, 28, 27, 23, 22, 20, 17, 16, 14, 12, 11, 92, 88, 87, 80, 77, 76, 71,
];
const today = 10;
const chosen = 27;

/** The bars alone, filling the height they are given. */
export function MonthBars({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('flex items-end gap-[3px] sm:gap-1.5 lg:gap-2', className)}>
      {days.map((share, day) => (
        <span
          key={day}
          style={{ height: `${share}%`, animationDelay: `${120 + day * 18}ms` }}
          className={cn(
            'flex-1 origin-bottom animate-rise rounded-t-sm',
            day === chosen ? 'bg-brand-ink' : day <= today ? 'bg-brand-glow' : 'bg-brand-glow/30',
          )}
        />
      ))}
    </div>
  );
}

/** Original artwork of the product's question: what is left on a chosen day. Colors come from tokens. */
export function MonthScene({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden bg-brand', className)}>
      <div className="absolute inset-x-0 bottom-0 h-3/4 bg-[radial-gradient(75%_100%_at_70%_100%,var(--brand-glow),transparent)] opacity-20" />
      <MonthBars className="absolute inset-x-6 bottom-0 h-3/5 lg:inset-x-12 lg:h-1/2" />
    </div>
  );
}
