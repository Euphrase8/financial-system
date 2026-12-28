import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Avatar } from '@/components/ui/Avatar';
import type { Formatters } from '@/lib/format';

export interface Change {
  field: string;
  from?: string;
  to?: string;
}

export interface Activity {
  id: string;
  /** Leave out for the system itself. */
  actor?: string;
  /** Continues the name: "approved this invoice". */
  action: string;
  at: string;
  changes?: Change[];
  note?: ReactNode;
}

interface TimelineProps {
  /** Newest first. */
  items: Activity[];
  format: Formatters;
  systemName?: string;
}

/** Who did what and when, grouped by day. */
export function Timeline({ items, format, systemName = 'System' }: TimelineProps) {
  const days = new Map<string, Activity[]>();
  for (const item of items) {
    const day = format.date(item.at);
    days.set(day, [...(days.get(day) ?? []), item]);
  }
  if (items.length === 0) return <p className="py-8 text-center text-muted">No activity yet</p>;

  return (
    <div className="grid gap-7">
      {[...days].map(([day, entries]) => (
        <section key={day}>
          <h3 className="mb-3 text-xs font-medium text-muted">{day}</h3>
          <ol>
            {entries.map((item) => (
              <li
                key={item.id}
                className="relative flex gap-3 pb-5 before:absolute before:top-9 before:bottom-1 before:left-4 before:w-px before:bg-line last:pb-0 last:before:hidden"
              >
                <Avatar name={item.actor ?? systemName} />
                <div className="min-w-0 flex-1 pt-1.5">
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="min-w-0 leading-5">
                      <span className="font-medium">{item.actor ?? systemName}</span> {item.action}
                    </p>
                    <time dateTime={item.at} title={format.dateTime(item.at)} className="shrink-0 text-xs text-muted">
                      {format.ago(item.at)}
                    </time>
                  </div>
                  {item.changes && <ChangeList changes={item.changes} />}
                  {item.note && <p className="mt-1.5 leading-6 text-muted">{item.note}</p>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

/** Before and after, side by side. */
export function ChangeList({ changes }: { changes: Change[] }) {
  return (
    <dl className="mt-2 grid gap-1.5 text-[13px]">
      {changes.map(({ field, from, to }) => (
        <div key={field} className="flex flex-wrap items-baseline gap-x-2">
          <dt className="text-muted">{field}</dt>
          <dd className="flex min-w-0 flex-wrap items-center gap-x-2">
            <span className="sr-only">from</span>
            <span className="break-all text-muted line-through decoration-control">{from || 'Empty'}</span>
            <ArrowRight aria-hidden size={14} strokeWidth={1.75} className="text-muted" />
            <span className="sr-only">to</span>
            <span className="font-medium break-all">{to || 'Empty'}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
