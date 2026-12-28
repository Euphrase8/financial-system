import { formatDay, type Day } from '@/lib/dates';
import type { Analytics, Period } from './api';

export const periods: { value: Period; label: string }[] = [
  { value: '4w', label: '4 weeks' },
  { value: '13w', label: '3 months' },
  { value: '12m', label: '12 months' },
];

export const isPeriod = (value: string | null): value is Period => periods.some((period) => period.value === value);

const shownCategories = 5;

export const dayLabel = (day: Day) => formatDay(day, 'en-GB', { day: 'numeric', month: 'short' });

/** A week is named by its first day, a month by its name. */
export const spanLabel = (period: Period, from: Day) => (period === '12m' ? formatDay(from, 'en-GB', { month: 'short' }) : dayLabel(from));

/** The entries of a period, narrowed to what a figure counts. */
export const entriesIn = ({ from, to }: Pick<Analytics, 'from' | 'to'>, filter: Record<string, string> = {}) =>
  `/activity?${new URLSearchParams({ ...filter, from, to })}`;

/** The largest categories with fees among them. What is left is one row, so the rows add up to all spending. */
export function spendingRows(analytics: Analytics): { label: string; value: number; to?: string }[] {
  const { spending, fees, fees_id } = analytics;
  const all = [...spending, ...(fees > 0 ? [{ id: fees_id, name: 'Fees', amount: fees }] : [])].sort((a, b) => b.amount - a.amount);
  const rows = all.slice(0, shownCategories).map(({ id, name, amount }) => ({ label: name, value: amount, to: entriesIn(analytics, { category_id: id }) }));
  const rest = all.slice(shownCategories).reduce((sum, { amount }) => sum + amount, 0);
  return rest > 0 ? [...rows, { label: 'Everything else', value: rest, to: entriesIn(analytics, { type: 'expense' }) }] : rows;
}

/** "+12%", for a change of 0.12. */
export const percent = (change: number) =>
  new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(change);
