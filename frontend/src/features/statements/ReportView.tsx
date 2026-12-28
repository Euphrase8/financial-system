import type { ReactNode } from 'react';
import { DataTable, type Column } from '@/components/shared/DataTable';
import { EmptyState } from '@/components/shared/States';
import { useMe } from '@/features/identity/queries';
import { cn } from '@/lib/cn';
import { useWide } from '@/lib/use-wide';
import { moneyText } from '@/lib/money';
import type { Cell, Report, ReportColumn } from './api';
import { lineOf } from './statements';

interface Numbered {
  key: string;
  cells: Cell[];
}

/** These wait for a wider screen, and empty ones are left out. The files always have every column. */
const later = ['reference', 'note', 'source', 'from', 'to'];

export function ReportView({ report, action }: { report: Report; /** Below the totals. */ action?: ReactNode }) {
  const zone = useMe().time_zone;
  const wide = useWide();
  const { summary, rows, row_count, totals, columns } = report;
  const shown = columns.map((column, index) => ({ column, index })).filter(({ column, index }) => column.key !== 'source' && rows.some((row) => row[index] !== null && row[index] !== ''));
  const moment = (value: Cell) =>
    new Date(String(value)).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: zone });
  const show = ({ kind }: ReportColumn, value: Cell) => {
    if (value === null || value === '') return null;
    if (kind === 'money') return moneyText(Number(value));
    return kind === 'moment' ? moment(value) : String(value);
  };

  return (
    <>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-line px-4 py-5 sm:flex sm:flex-wrap sm:gap-x-12 sm:px-6">
        {summary.map(({ label, amount }) => (
          <div key={label} className="min-w-0">
            <dt className="truncate text-[13px] text-muted">{label}</dt>
            <dd className={cn('mt-1 text-lg font-semibold tabular-nums', amount < 0 && 'text-danger')}>{moneyText(amount)}</dd>
          </div>
        ))}
      </dl>
      {action && <div className="border-b border-line px-4 py-3 sm:px-6 print:hidden">{action}</div>}
      {rows.length === 0 && <EmptyState art="activity" title="Nothing in this period" />}
      {rows.length > 0 && wide && (
        <DataTable
          label={report.title}
          columns={shown.map(({ column, index }): Column<Numbered> => ({
            id: column.key,
            header: column.label,
            align: column.kind === 'money' ? 'right' : 'left',
            priority: later.includes(column.key) ? 3 : 1,
            cell: ({ cells }) => {
              const text = show(column, cells[index] ?? null);
              return column.kind === 'text' ? <span className="block max-w-36 truncate" title={text ?? undefined}>{text}</span> : <span className="whitespace-nowrap">{text}</span>;
            },
          }))}
          rows={rows.map((cells, index) => ({ key: String(index), cells }))}
          rowKey={({ key }) => key}
          emptyTitle="Nothing in this period"
        />
      )}
      {rows.length > 0 && !wide && (
        <ul aria-label={report.title} className="divide-y divide-line border-b border-line">
          {rows.map((cells, index) => {
            const line = lineOf(report, cells);
            return (
              <li key={index} className="flex items-start justify-between gap-4 px-4 py-3 sm:px-6">
                <div className="min-w-0">
                  <p className="truncate font-medium">{line.title}</p>
                  <p className="truncate text-[13px] text-muted">{[line.moment && moment(line.moment), line.detail !== line.title && line.detail].filter(Boolean).join(', ')}</p>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p className={cn('font-semibold', line.amount > 0 && line.balance !== undefined && 'text-success')}>{moneyText(line.amount)}</p>
                  {line.balance !== undefined && <p className="text-[13px] text-muted">{moneyText(line.balance)}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {rows.length > 0 && (
        <dl className="flex flex-wrap justify-end gap-x-8 gap-y-2 px-4 py-4 text-right sm:px-6">
          {columns.map((column, index) =>
            column.kind === 'money' && column.key !== 'balance' ? (
              <div key={column.key}>
                <dt className="text-[13px] text-muted">{`Total ${column.label.toLowerCase()}`}</dt>
                <dd className="font-semibold tabular-nums">{moneyText(Number(totals[index] ?? 0))}</dd>
              </div>
            ) : null,
          )}
        </dl>
      )}
      {row_count > rows.length && (
        <p className="border-t border-line px-4 py-4 text-muted sm:px-6">{`The first ${rows.length} of ${row_count.toLocaleString('en-GB')} are shown. The file has all of them.`}</p>
      )}
    </>
  );
}
