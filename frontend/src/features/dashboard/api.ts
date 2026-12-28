import type { DayFree } from '@/features/forecast/api';
import type { Account } from '@/features/ledger/api';
import type { MonthItem } from '@/features/planning/api';
import type { Goal, Investment } from '@/features/wealth/api';
import { api, type Single } from '@/lib/api';
import type { Day } from '@/lib/dates';

export type WarningKind = 'below_zero' | 'akiba_spent' | 'late_bill' | 'late_income' | 'unexplained' | 'short_ahead';
export type NextStep = 'account' | 'salary' | 'daily_limit' | 'bill' | 'entry';

export interface Warning {
  kind: WarningKind;
  /** The account or planned item it is about. */
  id: string;
  title: string;
  on: Day | '';
  amount: number;
}

interface CategoryTotal {
  id: string;
  name: string;
  amount: number;
}

/** All amounts are minor units. */
export interface Home {
  today: Day;
  free_to_spend: number;
  total: number;
  set_aside: number;
  emergency: number;
  daily_limit: number;
  spent_today: number;
  left_today: number | null;
  lowest: DayFree;
  warnings: Warning[];
  next_step: NextStep | null;
  payday: { on: Day; days: number; title: string; amount: number } | null;
  bills: MonthItem[];
  accounts: Account[];
  month: { period: string; income: number; spent: number; fees: number; fees_id: string; sources: CategoryTotal[]; spending: CategoryTotal[] };
  goals: Goal[];
  investments: Investment[];
}

export type Period = '4w' | '13w' | '12m';

/** Every chart of one period. All amounts are minor units. */
export interface Analytics {
  from: Day;
  to: Day;
  /** All money at the end of a day, from the first entry on. */
  balances: { on: Day; balance: number }[];
  /** Weeks or months, oldest first. */
  spans: { from: Day; to: Day; income: number; spent: number }[];
  income: number;
  spent: number;
  fees: number;
  fees_id: string;
  sources: CategoryTotal[];
  spending: CategoryTotal[];
  /** The same length of time before, when the records reach back that far. */
  before: { income: number; spent: number } | null;
}

/** Newest first. A day that has not come yet is missing. */
export interface MonthSpending {
  period: string;
  spent: number;
  days: number[];
}

export const homeApi = {
  spending: async (signal?: AbortSignal) => (await api<Single<MonthSpending[]>>('/dashboard/spending', { signal })).data,
  analytics: async (period: Period, signal?: AbortSignal) => (await api<Single<Analytics>>('/dashboard/analytics', { query: { period }, signal })).data,
  home: async (signal?: AbortSignal) => (await api<Single<Home>>('/dashboard', { signal })).data,
};
