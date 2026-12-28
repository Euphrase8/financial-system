import { Link } from 'react-router-dom';

export interface Ranked {
  label: string;
  value: number;
  to?: string;
}

/** Ranked comparison, largest first, on the same rows as any list beside it. One color, because length already shows the size. */
export function BarList({ rows, format }: { rows: Ranked[]; format: (value: number) => string }) {
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const top = Math.max(1, ...sorted.map(({ value }) => value));
  return (
    <ul>
      {sorted.map(({ label, value, to }, index) => (
        <li key={label} className="relative flex h-11 items-center justify-between gap-4 border-b border-line">
          {to ? (
            <Link to={to} className="truncate transition-colors hover:text-accent">
              {label}
            </Link>
          ) : (
            <span className="truncate">{label}</span>
          )}
          <span className="font-medium tabular-nums">{format(value)}</span>
          <span
            aria-hidden
            className="absolute -bottom-px left-0 h-[3px] origin-left animate-extend rounded-r-full bg-[var(--chart-1)]"
            style={{ width: `${(Math.max(0, value) / top) * 100}%`, animationDelay: `${index * 50}ms` }}
          />
        </li>
      ))}
    </ul>
  );
}
