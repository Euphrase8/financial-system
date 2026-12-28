import { api, type Single } from '@/lib/api';
import type { Day } from '@/lib/dates';

/** 2026-12 */
export type Month = string;
export type PlanKind = 'salary' | 'income' | 'bill';
export type PlanStatus = 'done' | 'skipped' | 'late' | 'due_today' | 'upcoming';

/** All amounts are minor units. */
export interface MonthState {
  period: Month;
  due_on: Day;
  status: PlanStatus;
  /** As it was planned when the month was settled. */
  expected: number;
  actual: number | null;
  difference: number | null;
  transaction_id: string | null;
}

export interface PlanItem {
  id: string;
  kind: PlanKind;
  title: string;
  amount: number;
  schedule: 'monthly' | 'once';
  due_day: number | null;
  due_on: Day | null;
  starts_on: Day;
  ends_on: Day | null;
  confirmed: boolean;
  account_id: string | null;
  category_id: string | null;
  archived_at: string | null;
}

export interface MonthItem extends PlanItem {
  month: MonthState;
}

export interface PlanChanges {
  title?: string;
  amount?: number;
  due_day?: number;
  due_on?: Day;
  confirmed?: boolean;
  /** Empty means no account. */
  account_id?: string;
  category_id?: string;
  archived?: boolean;
}

export interface NewPlanItem extends PlanChanges {
  client_id: string;
  kind: PlanKind;
  title: string;
  amount: number;
  schedule: 'monthly' | 'once';
  starts_on?: Day;
}

export interface Daily {
  /** 0 when none is set. */
  limit: number;
  spent_today: number;
  left_today: number | null;
  average: number | null;
  record_days: number;
  prediction: number;
  days: { on: Day; spent: number }[];
}

const data = async <T>(answer: Promise<Single<T>>) => (await answer).data;

export const planningApi = {
  month: (month: Month, signal?: AbortSignal) => data(api<Single<MonthItem[]>>('/plan/items', { query: { month }, signal })),
  all: (signal?: AbortSignal) => data(api<Single<PlanItem[]>>('/plan/items', { signal })),
  daily: (signal?: AbortSignal) => data(api<Single<Daily>>('/plan/daily', { signal })),
  add: (body: NewPlanItem) => data(api<Single<PlanItem>>('/plan/items', { method: 'POST', body })),
  change: (id: string, body: PlanChanges) => data(api<Single<PlanItem>>(`/plan/items/${id}`, { method: 'PATCH', body })),
  skip: (id: string, period: Month) => data(api<Single<PlanItem>>(`/plan/items/${id}/skip`, { method: 'POST', body: { period } })),
  restore: (id: string, period: Month) => data(api<Single<PlanItem>>(`/plan/items/${id}/skip`, { method: 'DELETE', body: { period } })),
};
