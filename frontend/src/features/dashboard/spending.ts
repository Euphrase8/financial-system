import { formatDay } from '@/lib/dates';
import type { Home, MonthSpending } from './api';

const palette = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)'];

export interface Share {
  id: string;
  name: string;
  amount: number;
  /** Of everything spent, 0 to 1. */
  part: number;
  color: string;
}

/** The four largest categories of the month with fees among them. The rest is one share. */
export function sharesOf({ spending, fees, fees_id, spent }: Home['month']): Share[] {
  if (spent <= 0) return [];
  const all = [...spending, ...(fees > 0 ? [{ id: fees_id, name: 'Fees', amount: fees }] : [])].filter(({ amount }) => amount > 0).sort((a, b) => b.amount - a.amount);
  const shares = all.slice(0, palette.length).map((one, index) => ({ ...one, part: one.amount / spent, color: palette[index] ?? '' }));
  const rest = all.slice(palette.length).reduce((sum, { amount }) => sum + amount, 0);
  return rest > 0 ? [...shares, { id: '', name: 'Everything else', amount: rest, part: rest / spent, color: 'var(--chart-quiet)' }] : shares;
}

export const monthName = (period: string, month: 'short' | 'long' = 'short') => formatDay(`${period}-01`, 'en-GB', { month });

export const daysIn = (period: string) => new Date(Date.UTC(Number(period.slice(0, 4)), Number(period.slice(5, 7)), 0)).getUTCDate();

/** What a month had cost by the same day of the month as today. */
export const spentBy = ({ days }: MonthSpending, day: number) => days.slice(0, day).reduce((sum, amount) => sum + amount, 0);

/** What the month had cost at the end of each day. */
export function runningTotal({ days }: MonthSpending): number[] {
  let sum = 0;
  return days.map((amount) => (sum += amount));
}

/** This month against another one, both up to the same day. */
export function paceOf(now: MonthSpending, other: MonthSpending, day: number) {
  const difference = now.spent - spentBy(other, day);
  return { more: difference > 0, amount: Math.abs(difference) };
}

export function ordinal(day: number): string {
  const ending = { one: 'st', two: 'nd', few: 'rd', other: 'th', zero: 'th', many: 'th' }[new Intl.PluralRules('en-GB', { type: 'ordinal' }).select(day)];
  return `${day}${ending}`;
}

export function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  return hour < 17 ? 'Good afternoon' : 'Good evening';
}
