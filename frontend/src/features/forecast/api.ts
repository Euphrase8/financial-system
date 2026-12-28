import { api, type Single } from '@/lib/api';
import type { Day } from '@/lib/dates';

export type Verdict = 'safe' | 'tight' | 'not_yet';

/** All amounts are minor units. Minus goes out. */
export interface Money {
  on: Day;
  title: string;
  amount: number;
}

export interface DayFree {
  on: Day;
  free: number;
}

interface Basis {
  today: Day;
  free: number;
  daily_use: number;
  emergency: number;
  /** Due today or earlier. Bills count today, income does not count until it is recorded. */
  late_bills: Money[];
  late_income: Money[];
  /** Not confirmed, so not counted. */
  possible_income: Money[];
  next_income: Money | null;
  /** Average over the next year. Below zero, more goes out than comes in. */
  monthly_change: number;
}

export interface Forecast extends Basis {
  /** The most that can be spent today and stay above the emergency minimum. */
  max_now: number;
  lowest: DayFree;
  series: DayFree[];
  events: Money[];
  last_month: { month: string; predicted: number; actual: number; made_at: string } | null;
}

export interface Question {
  title: string;
  amount: number;
  fee: number;
  buy_on: Day;
  target_on: Day;
}

export interface Transfer {
  from_id: string;
  from: string;
  to_id: string;
  to: string;
  amount: number;
}

export interface Answer extends Basis {
  title: string;
  amount: number;
  fee: number;
  buy_on: Day;
  verdict: Verdict;
  target: { on: Day; without: number; with: number };
  lowest: DayFree;
  lowest_without: DayFree;
  max_now: number;
  first_safe_on: Day | null;
  accounts: { id: string; name: string; free: number; enough: boolean }[];
  /** Needed first when no account can pay alone. */
  transfers: Transfer[];
  series: { on: Day; without: number; with: number }[];
}

export interface SavedQuestion extends Question {
  id: string;
  verdict: Verdict;
  created_at: string;
  verdict_today: Verdict;
  /** The first safe day as it looks now. */
  safe_from: Day | null;
}

const data = async <T>(answer: Promise<Single<T>>) => (await answer).data;

export const forecastApi = {
  forecast: (signal?: AbortSignal) => data(api<Single<Forecast>>('/forecast', { signal })),
  check: (body: Question, signal?: AbortSignal) => data(api<Single<Answer>>('/forecast/check', { method: 'POST', body, signal })),
  saved: (signal?: AbortSignal) => data(api<Single<SavedQuestion[]>>('/forecast/checks', { signal })),
  save: (body: Question & { client_id: string }) => data(api<Single<SavedQuestion>>('/forecast/checks', { method: 'POST', body })),
  remove: (id: string) => api<void>(`/forecast/checks/${id}`, { method: 'DELETE' }),
};
