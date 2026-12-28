import type { StatusTone } from '@/components/shared/StatusText';
import { formatDay, monthEnd, type Day } from '@/lib/dates';
import { moneyText } from '@/lib/money';
import type { Home, NextStep, Warning } from './api';

const shortDay = (day: Day) => formatDay(day, 'en-GB', { day: 'numeric', month: 'short' });

export interface Notice {
  text: string;
  detail: string;
  tone: StatusTone;
  to: string;
}

/** What is wrong in a few words, and where to put it right. */
export function noticeOf({ kind, id, title, on, amount }: Warning): Notice {
  const plan = `/plan?month=${on.slice(0, 7)}`;
  switch (kind) {
    case 'below_zero':
      return { text: `${title} is below zero`, detail: moneyText(amount), tone: 'danger', to: `/accounts/${id}` };
    case 'akiba_spent':
      return { text: `Akiba in ${title} was used`, detail: `${moneyText(amount)} is missing`, tone: 'danger', to: `/accounts/${id}` };
    case 'late_bill':
      return { text: `${title} is late`, detail: `Due ${shortDay(on as Day)}`, tone: 'danger', to: plan };
    case 'late_income':
      return { text: `${title} is not recorded`, detail: `Expected ${shortDay(on as Day)}`, tone: 'warning', to: plan };
    case 'unexplained':
      return { text: `${title} did not match`, detail: `${moneyText(Math.abs(amount))} ${amount < 0 ? 'missing' : 'extra'}`, tone: 'warning', to: `/accounts/${id}` };
    case 'short_ahead':
      return { text: 'Money gets short', detail: `${moneyText(amount)} on ${shortDay(on as Day)}`, tone: 'warning', to: '/plan/buy' };
  }
}

export const steps: Record<NextStep, { title: string; action: string; to?: string }> = {
  account: { title: 'Add where your money is', action: 'Add account', to: '/accounts' },
  salary: { title: 'Add your salary, so the days until payday count', action: 'Add salary', to: '/plan' },
  daily_limit: { title: 'Set what an ordinary day may cost', action: 'Set limit', to: '/plan' },
  bill: { title: 'Add rent and other monthly bills', action: 'Add bill', to: '/plan' },
  entry: { title: 'Record the first thing you pay today', action: 'Add entry' },
};

/** The entries behind a figure of this month. */
export function entriesOf({ month: { period } }: Home, filter: Record<string, string> = {}): string {
  const from = `${period}-01`;
  return `/activity?${new URLSearchParams({ ...filter, from, to: monthEnd(from) })}`;
}

export function paydayText({ payday }: Home): string {
  if (!payday) return 'Next 30 days';
  return payday.days === 1 ? 'Payday is tomorrow' : `${payday.days} days to payday`;
}
