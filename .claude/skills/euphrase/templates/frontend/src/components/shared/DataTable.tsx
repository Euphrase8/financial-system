import { ArrowUp } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { useRowMotion } from '@/components/motion/use-row-motion';
import { Checkbox } from '@/components/ui/Checkbox';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { EmptyState, ErrorState } from './States';
import type { EmptyArt } from './EmptyIllustration';

export interface Column<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: 'left' | 'right';
  sortable?: boolean;
  /** 1 always shows, 2 from tablet, 3 from laptop. */
  priority?: 1 | 2 | 3;
}

export interface Selection<T> {
  selected: ReadonlySet<string>;
  onChange: (selected: Set<string>) => void;
  /** Names the row for assistive technology: "Order 1042". */
  labelFor: (row: T) => string;
}

interface DataTableProps<T> {
  /** Accessible name of the table. */
  label: string;
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  /** Server sort such as "name" or "-created_at". */
  sort?: string;
  onSortChange?: (sort: string) => void;
  refreshing?: boolean;
  selection?: Selection<T>;
  /** Icon buttons or one menu at the end of each row. */
  rowActions?: (row: T) => ReactNode;
  /** Rows with an action in progress. */
  busyRows?: ReadonlySet<string>;
  error?: string;
  onRetry?: () => void;
  emptyTitle: string;
  /** Which flat illustration marks the empty table. */
  emptyArt?: EmptyArt;
  emptyDescription?: ReactNode;
  emptyAction?: ReactNode;
  footer?: ReactNode;
}

const PRIORITY = { 1: '', 2: 'hidden md:table-cell print:table-cell', 3: 'hidden lg:table-cell print:table-cell' } as const;
const SKELETON_ROWS = [1, 2, 3, 4, 5, 6];

function cellClass<T>(column: Column<T>): string {
  return cn(
    'px-4 py-1 first:pl-4 sm:first:pl-6 sm:last:pr-6',
    column.align === 'right' ? 'text-right tabular-nums' : 'text-left',
    PRIORITY[column.priority ?? 1],
  );
}

export function DataTable<T>({
  label,
  columns,
  rows,
  rowKey,
  sort,
  onSortChange,
  refreshing = false,
  selection,
  rowActions,
  busyRows,
  error,
  onRetry,
  emptyTitle,
  emptyArt = 'search',
  emptyDescription,
  emptyAction,
  footer,
}: DataTableProps<T>) {
  const body = useRef<HTMLTableSectionElement>(null);
  const keys = rows?.map(rowKey) ?? [];
  useRowMotion(body, keys.join('|'));

  if (error && !rows) return <ErrorState message={error} onRetry={onRetry} />;
  if (rows?.length === 0)
    return <EmptyState title={emptyTitle} art={emptyArt} description={emptyDescription} action={emptyAction} />;

  return (
    <div>
      {!rows && (
        <p role="status" className="sr-only">
          Loading {label}
        </p>
      )}
      {error && (
        <p role="alert" className="border-b border-line px-4 py-2 text-danger sm:px-6">
          {error}
        </p>
      )}
      <div className="relative scroll-x" aria-busy={!rows || refreshing}>
        <table aria-label={label} className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="h-10 border-b border-line text-muted">
              {selection && (
                <th scope="col" className={selectCell}>
                  <SelectAll keys={keys} selection={selection} />
                </th>
              )}
              {columns.map((column) => (
                <HeaderCell key={column.id} column={column} sort={sort} onSortChange={onSortChange} />
              ))}
              {rowActions && (
                <th scope="col" className={actionCell}>
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody ref={body} className={cn('transition-opacity', refreshing && 'opacity-60')}>
            {rows
              ? rows.map((row) => {
                  const key = rowKey(row);
                  const busy = busyRows?.has(key) ?? false;
                  return (
                    <tr
                      key={key}
                      data-row={key}
                      aria-busy={busy || undefined}
                      className={cn(
                        'h-11 border-b border-line transition-[background-color,opacity] duration-150 hover:bg-sunken has-checked:bg-accent/6',
                        busy && 'opacity-55',
                      )}
                    >
                      {selection && (
                        <td className={selectCell}>
                          <Checkbox
                            aria-label={`Select ${selection.labelFor(row)}`}
                            checked={selection.selected.has(key)}
                            disabled={busy}
                            onChange={() => selection.onChange(toggle(selection.selected, [key]))}
                          />
                        </td>
                      )}
                      {columns.map((column) => (
                        <td key={column.id} className={cellClass(column)}>
                          {column.cell(row)}
                        </td>
                      ))}
                      {rowActions && <td className={actionCell}>{rowActions(row)}</td>}
                    </tr>
                  );
                })
              : SKELETON_ROWS.map((row) => (
                  <tr key={row} className="h-11 border-b border-line">
                    {selection && (
                      <td className={selectCell}>
                        <Skeleton className="w-4" />
                      </td>
                    )}
                    {columns.map((column) => (
                      <td key={column.id} className={cellClass(column)}>
                        <Skeleton className={cn('w-24', column.align === 'right' && 'ml-auto w-16')} />
                      </td>
                    ))}
                    {rowActions && (
                      <td className={actionCell}>
                        <Skeleton className="mr-2 ml-auto w-4" />
                      </td>
                    )}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}

const selectCell = 'w-10 pl-4 text-left sm:pl-6 print:hidden';
const actionCell = 'w-14 pr-2 text-right sm:pr-4 print:hidden';

/** Removes the keys when all are present, otherwise adds them. */
function toggle(current: ReadonlySet<string>, keys: string[]): Set<string> {
  const next = new Set(current);
  const remove = keys.every((key) => next.has(key));
  for (const key of keys) {
    if (remove) next.delete(key);
    else next.add(key);
  }
  return next;
}

function SelectAll<T>({ keys, selection }: { keys: string[]; selection: Selection<T> }) {
  const count = keys.filter((key) => selection.selected.has(key)).length;
  return (
    <Checkbox
      aria-label="Select all on this page"
      checked={count === 0 ? false : count === keys.length || 'mixed'}
      disabled={keys.length === 0}
      onChange={() => selection.onChange(toggle(selection.selected, keys))}
    />
  );
}

interface HeaderCellProps<T> {
  column: Column<T>;
  sort?: string;
  onSortChange?: (sort: string) => void;
}

function HeaderCell<T>({ column, sort, onSortChange }: HeaderCellProps<T>) {
  const ascending = sort === column.id;
  const descending = sort === `-${column.id}`;
  if (!column.sortable || !onSortChange) {
    return (
      <th scope="col" className={cn(cellClass(column), 'font-medium')}>
        {column.header}
      </th>
    );
  }
  return (
    <th
      scope="col"
      aria-sort={ascending ? 'ascending' : descending ? 'descending' : 'none'}
      className={cn(cellClass(column), 'font-medium')}
    >
      <button
        type="button"
        className={cn(
          'group/sort inline-flex h-8 items-center gap-1 transition-colors hover:text-ink',
          column.align === 'right' && 'flex-row-reverse',
        )}
        onClick={() => onSortChange(ascending ? `-${column.id}` : column.id)}
      >
        {column.header}
        <ArrowUp
          aria-hidden
          size={14}
          strokeWidth={1.75}
          className={cn(
            'transition-[rotate,opacity] duration-200 ease-out',
            descending && 'rotate-180',
            !ascending && !descending && 'opacity-0 group-hover/sort:opacity-50 group-focus-visible/sort:opacity-50',
          )}
        />
      </button>
    </th>
  );
}
