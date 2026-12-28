import { addDays, addMonths, monthEnd, monthStart, type Day } from '@/lib/dates';
import { save } from '@/lib/csv';
import type { Cell, Report, StatementType } from './api';

export const statementTypes: { value: StatementType; label: string }[] = [
  { value: 'account', label: 'One account' },
  { value: 'all', label: 'All accounts' },
  { value: 'month', label: 'Summary' },
  { value: 'investment', label: 'Investment' },
  { value: 'akiba', label: 'Akiba' },
  { value: 'fees', label: 'Fees' },
  { value: 'debts', label: 'Debts' },
];

export type PeriodName = 'this-month' | 'last-month' | 'this-year' | 'custom';

export const periodNames: { value: PeriodName; label: string }[] = [
  { value: 'this-month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'this-year', label: 'This year' },
  { value: 'custom', label: 'Other days' },
];

export function periodOf(name: Exclude<PeriodName, 'custom'>, now: Day): { from: Day; to: Day } {
  if (name === 'this-year') return { from: `${now.slice(0, 4)}-01-01`, to: now };
  if (name === 'this-month') return { from: monthStart(now), to: now };
  const before = addDays(monthStart(now), -1);
  return { from: monthStart(before), to: monthEnd(before) };
}

export const isType = (value: string | null): value is StatementType => statementTypes.some((one) => one.value === value);

/** One movement as a phone shows it. */
export interface Line {
  title: string;
  detail: string;
  moment?: string;
  amount: number;
  balance?: number;
}

/** The first of these that is filled names the row. */
const titles = ['purpose', 'title', 'person', 'item'];
const details = ['category', 'what', 'account', 'from', 'group'];

export function lineOf({ columns }: Pick<Report, 'columns'>, row: Cell[]): Line {
  const cell = (key: string) => row[columns.findIndex((column) => column.key === key)] ?? null;
  const first = (keys: string[]) => String(keys.map(cell).find(Boolean) ?? '');
  const amount = (key: string) => Number(cell(key) ?? 0);
  const moment = cell('date');
  const hasBalance = columns.some(({ key }) => key === 'balance');
  return {
    title: first(titles) || first(details),
    detail: first(details),
    moment: moment === null ? undefined : String(moment),
    amount: columns.some(({ key }) => key === 'in') ? amount('in') - amount('out') : amount('fee'),
    balance: hasBalance ? amount('balance') : undefined,
  };
}

/** Phones open their share menu. Everything else saves the file. */
export async function hand(file: File, touch = window.matchMedia('(pointer: coarse)').matches): Promise<void> {
  if (touch && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return;
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return; // the person closed the menu
    }
  }
  save(file, file.name);
}

/** Five years back is the longest statement. */
export const earliest = (to: Day): Day => addDays(addMonths(to, -60), 1);
