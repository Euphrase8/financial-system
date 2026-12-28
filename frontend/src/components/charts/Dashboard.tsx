import { ChartNoAxesColumn, Table } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ErrorState } from '@/components/shared/States';
import { IconButton } from '@/components/ui/IconButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import type { ChartSeries } from './Plot';

/**
 * Twelve equal columns split by hairlines. Every row must add up to twelve, so
 * panel edges line up down the page. It follows its own width, not the window's,
 * because the sidebar takes a changing share of the screen.
 */
export function Dashboard({ children, refreshing = false, className }: { children: ReactNode; refreshing?: boolean; className?: string }) {
  return (
    <div className={cn('@container border-b border-line', className)}>
      <div
        aria-busy={refreshing}
        className={cn(
          'grid grid-cols-1 gap-px bg-line transition-opacity duration-200 @3xl:grid-cols-12',
          refreshing && 'opacity-50',
        )}
      >
        {children}
      </div>
    </div>
  );
}

const SPANS = {
  4: '@3xl:col-span-4',
  6: '@3xl:col-span-6',
  8: '@3xl:col-span-8',
  12: '@3xl:col-span-12',
} as const;

interface TableData {
  /** Name of the first column, such as Day or Month. */
  heading: string;
  labels: string[];
  series: ChartSeries[];
  format: (value: number) => string;
}

interface PanelProps {
  title: string;
  span: keyof typeof SPANS;
  /** The same numbers as a table, for exact reading and for screen readers. */
  table?: TableData;
  /** Shown when there are two or more series. */
  legend?: ChartSeries[];
  /** Content height, held while loading so nothing moves. */
  height?: number;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  className?: string;
  children: ReactNode;
}

export function Panel({ title, span, table, legend, height = 240, loading, error, onRetry, className, children }: PanelProps) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section aria-label={title} className={cn('min-w-0 bg-canvas p-4 sm:px-6 sm:py-5', SPANS[span], className)}>
      <div className="mb-3 flex min-h-8 items-center gap-4">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</h2>
        {legend && legend.length > 1 && (
          <ul className="flex flex-wrap justify-end gap-x-4 text-xs text-muted">
            {legend.map(({ name, color }) => (
              <li key={name} className="flex items-center gap-1.5">
                <span aria-hidden className="size-2 rounded-[2px]" style={{ background: color }} />
                {name}
              </li>
            ))}
          </ul>
        )}
        {table && (
          <IconButton
            icon={asTable ? ChartNoAxesColumn : Table}
            label={asTable ? `Show ${title} as a chart` : `Show ${title} as a table`}
            onClick={() => setAsTable(!asTable)}
            className="-mr-2"
          />
        )}
      </div>
      {error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : loading ? (
        <div role="status">
          <span className="sr-only">Loading {title}</span>
          <Skeleton className="w-full" style={{ height }} />
        </div>
      ) : asTable && table ? (
        <ChartTable caption={title} height={height} {...table} />
      ) : (
        children
      )}
    </section>
  );
}

function ChartTable({ caption, height, heading, labels, series, format }: TableData & { caption: string; height: number }) {
  return (
    <div className="scroll-y animate-step" style={{ height }}>
      <table className="w-full text-[13px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-muted">
            <th scope="col" className="py-2 text-left font-medium">
              {heading}
            </th>
            {series.map(({ name }) => (
              <th key={name} scope="col" className="py-2 pl-4 text-right font-medium">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((label, index) => (
            <tr key={label} className="border-b border-line last:border-b-0">
              <th scope="row" className="py-2 text-left font-normal">
                {label}
              </th>
              {series.map(({ name, values }) => (
                <td key={name} className="py-2 pl-4 text-right tabular-nums">
                  {format(values[index] ?? 0)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
