import type { StatusTone } from '@/components/shared/StatusText';
import type { Draft } from '@/features/ledger/entry';
import { addMonths, formatDay } from '@/lib/dates';
import { fromMinor } from '@/lib/money';
import type { Month, MonthItem, PlanItem } from './api';

export const monthName = (month: Month) => formatDay(`${month}-01`, 'en-GB', { month: 'long', year: 'numeric' });
export const moveMonth = (month: Month, by: number): Month => addMonths(`${month}-01`, by).slice(0, 7);
export const isMonth = (text: string | null): text is Month => /^20\d\d-(0[1-9]|1[0-2])$/.test(text ?? '');

export const isBill = ({ kind }: PlanItem) => kind === 'bill';
/** Money that may come is listed, and never counted. */
export const isPossible = ({ confirmed, month }: MonthItem) => !confirmed && month.status !== 'done';

/** What the item does to the month: the real amount once it is known, nothing when skipped. */
const weight = ({ month }: MonthItem) => (month.status === 'skipped' ? 0 : (month.actual ?? month.expected));

export function totals(items: MonthItem[]) {
  const counted = items.filter((item) => !isPossible(item));
  const sum = (list: MonthItem[], read: (item: MonthItem) => number) => list.reduce((total, item) => total + read(item), 0);
  const side = (list: MonthItem[]) => ({
    /** Skipped months were not wanted, so they are not expected either. */
    planned: sum(list.filter(({ month }) => month.status !== 'skipped'), ({ month }) => month.expected),
    settled: sum(list, ({ month }) => month.actual ?? 0),
    likely: sum(list, weight),
  });
  const income = side(counted.filter((item) => !isBill(item)));
  const bills = side(counted.filter(isBill));
  return { income, bills, left: income.likely - bills.likely };
}

export function statusOf(item: MonthItem): { label: string; tone: StatusTone } {
  const { status } = item.month;
  if (status === 'done') return { label: isBill(item) ? 'Paid' : 'Received', tone: 'success' };
  if (status === 'skipped') return { label: 'Skipped', tone: 'neutral' };
  if (isPossible(item)) return { label: 'Not confirmed', tone: 'neutral' };
  if (status === 'late') return { label: 'Late', tone: 'danger' };
  if (status === 'due_today') return { label: 'Due today', tone: 'warning' };
  return { label: 'Upcoming', tone: 'neutral' };
}

/** The Add form, filled with everything the plan already knows. */
export const settleDraft = (item: MonthItem): Partial<Draft> => ({
  type: isBill(item) ? 'expense' : 'income',
  amount: fromMinor(item.amount),
  account: item.account_id ?? undefined,
  category: item.category_id ?? undefined,
  plan: { id: item.id, period: item.month.period, title: item.title, monthName: monthName(item.month.period), salary: item.kind === 'salary' },
});
