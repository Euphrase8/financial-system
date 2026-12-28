import { useRef } from 'react';
import { useRowMotion } from '@/components/motion/use-row-motion';
import { Button } from '@/components/ui/Button';
import { useMe } from '@/features/identity/queries';
import { cn } from '@/lib/cn';
import type { Day } from '@/lib/dates';
import { moneyText } from '@/lib/money';
import { Amount } from './Amount';
import type { Transaction, TransactionPage } from './api';
import { useEntries } from './entry-context';
import { entryDetail, entryTitle, isGain, typeIcon } from './kinds';
import { dayOf, dayTitle } from './moments';

interface EntryListProps {
  pages: TransactionPage[];
  /** A statement of one account also shows the balance after each row. */
  statement?: boolean;
  more?: { load: () => void; loading: boolean };
}

/** Rows under their day, each day with its total. */
export function EntryList({ pages, statement = false, more }: EntryListProps) {
  const zone = useMe().time_zone;
  const list = useRef<HTMLDivElement>(null);
  const totals = new Map(pages.flatMap(({ days }) => days).map(({ on, change }) => [on, change]));
  const days = new Map<Day, Map<string, Transaction>>();
  for (const entry of pages.flatMap(({ data }) => data)) {
    const day = dayOf(entry.occurred_at, zone);
    const rows = days.get(day) ?? new Map<string, Transaction>();
    // By ID, because an entry added meanwhile pushes rows onto the next page.
    days.set(day, rows.set(entry.id, entry));
  }
  useRowMotion(list, [...days.values()].flatMap((rows) => [...rows.keys()]).join());

  return (
    <div ref={list}>
      {[...days].map(([day, rows]) => (
        <section key={day} aria-label={dayTitle(day, zone)}>
          <header className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 flex h-10 items-center justify-between gap-4 border-b border-line bg-sunken px-4 text-[13px] sm:px-6">
            <h2 className="font-medium">{dayTitle(day, zone)}</h2>
            <span className="text-muted tabular-nums">{moneyText(totals.get(day) ?? 0, { signed: true })}</span>
          </header>
          <ul className="divide-y divide-line border-b border-line">
            {[...rows.values()].map((entry) => (
              <EntryRow key={entry.id} entry={entry} statement={statement} />
            ))}
          </ul>
        </section>
      ))}
      {more && (
        <div className="grid place-items-center p-6">
          <Button loading={more.loading} loadingText="Loading" onClick={more.load}>
            Show older
          </Button>
        </div>
      )}
    </div>
  );
}

function EntryRow({ entry, statement }: { entry: Transaction; statement: boolean }) {
  const { show } = useEntries();
  const Icon = typeIcon[entry.type];
  const detail = entryDetail(entry);
  return (
    <li data-row={entry.id}>
      <button
        type="button"
        onClick={() => show(entry)}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-sunken focus-visible:-outline-offset-2 sm:gap-4 sm:px-6"
      >
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-full bg-sunken text-muted', isGain(entry) && 'text-success')}>
          <Icon aria-hidden size={18} strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate font-medium', entry.voided_at && 'text-muted line-through')}>{entryTitle(entry)}</span>
          <span className="block truncate text-[13px] text-muted">
            {entry.voided_at ? 'Cancelled' : detail}
            {entry.note && !entry.voided_at && <span className="max-sm:hidden">{detail && ', '}{entry.note}</span>}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-medium">
            <Amount entry={entry} inAccount={statement} />
          </span>
          {statement && entry.balance !== undefined && <span className="block text-[13px] text-muted tabular-nums">{moneyText(entry.balance)}</span>}
        </span>
      </button>
    </li>
  );
}
