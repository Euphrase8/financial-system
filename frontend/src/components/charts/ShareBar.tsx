import { Link } from 'react-router-dom';

export interface Share {
  label: string;
  value: number;
  color: string;
  /** The filtered list behind the number. */
  to?: string;
}

interface ShareBarProps {
  parts: Share[];
  format: (value: number) => string;
  formatShare: (share: number) => string;
}

/** One whole split into a few parts. Every part is named with its amount and share. */
export function ShareBar({ parts, format, formatShare }: ShareBarProps) {
  const total = parts.reduce((sum, { value }) => sum + value, 0);
  return (
    <div className="flex h-full flex-col">
      <div aria-hidden className="flex h-2 shrink-0 origin-left animate-extend gap-0.5 overflow-hidden rounded-full">
        {parts
          .filter(({ value }) => value > 0)
          .map(({ label, value, color }) => (
            <span key={label} className="min-w-1" style={{ flex: `${value} 0 0`, background: color }} />
          ))}
      </div>
      <ul className="mt-3 grid flex-1 auto-rows-fr divide-y divide-line">
        {parts.map(({ label, value, color, to }) => (
          <li key={label} className="flex min-h-11 items-center gap-2">
            <span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: color }} />
            <span className="min-w-0 flex-1 truncate">
              {to ? (
                <Link to={to} className="transition-colors hover:text-accent">
                  {label}
                </Link>
              ) : (
                label
              )}
            </span>
            <span className="font-medium tabular-nums">{format(value)}</span>
            <span className="w-10 text-right text-muted tabular-nums">{formatShare(total ? value / total : 0)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
