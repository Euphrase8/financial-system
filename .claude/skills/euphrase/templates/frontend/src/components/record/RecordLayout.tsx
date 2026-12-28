import type { ReactNode } from 'react';
import { Breadcrumb, type Crumb } from '@/components/shared/Breadcrumb';
import { Tabs, type Tab } from '@/components/ui/Tabs';
import { cn } from '@/lib/cn';

interface RecordLayoutProps {
  trail: Crumb[];
  /** What people call this record: "Invoice 1042". */
  title: string;
  /** Beside the title: a StatusText. */
  status?: ReactNode;
  actions?: ReactNode;
  /** The two to four facts people open the record for. */
  facts?: Fact[];
  tabs: Tab[];
  tab: string;
  onTabChange: (tab: string) => void;
  /** Details that stay beside every tab, and move below it on small screens. */
  aside?: ReactNode;
}

/** One record on its own page: who it is, what state it is in, what can be done next. */
export function RecordLayout({ trail, title, status, actions, facts, tabs, tab, onTabChange, aside }: RecordLayoutProps) {
  return (
    <div className="mx-auto max-w-screen-xl pb-16">
      <header className="px-4 pt-3 sm:px-6">
        <Breadcrumb trail={trail} />
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="min-w-0 text-xl font-semibold tracking-tight">{title}</h1>
            {status}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        {facts && (
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 md:flex md:gap-x-12">
            {facts.map(({ label, value }) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="mt-0.5 truncate text-base font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </header>
      <div className={cn('mt-5', aside && 'border-line lg:grid lg:border-t lg:grid-cols-[minmax(0,1fr)_320px]')}>
        <div className={cn('min-w-0', aside && 'lg:border-r lg:border-line')}>
          <Tabs
            label={title}
            tabs={tabs}
            value={tab}
            onChange={onTabChange}
            className="px-4 sm:px-6"
            contentClassName="px-4 py-6 sm:px-6"
          />
        </div>
        {aside && (
          <aside className="border-line px-4 py-6 max-lg:border-t sm:px-6">{aside}</aside>
        )}
      </div>
    </div>
  );
}

export interface Fact {
  label: string;
  value: ReactNode;
}

/** Labels and values. Missing values say so instead of leaving a gap. */
export function DetailList({ title, items, columns = 1 }: { title?: string; items: Fact[]; columns?: 1 | 2 }) {
  return (
    <section>
      {title && <h2 className="mb-1 font-semibold">{title}</h2>}
      <dl className={cn('text-[13px]', columns === 2 && 'sm:grid sm:grid-cols-2 sm:gap-x-10')}>
        {items.map(({ label, value }) => (
          <div key={label} className="flex min-h-10 items-baseline justify-between gap-6 border-b border-line py-2.5 last:border-b-0">
            <dt className="shrink-0 text-muted">{label}</dt>
            <dd className="min-w-0 text-right break-words">
              {value === undefined || value === null || value === '' ? <span className="text-muted">Not set</span> : value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
