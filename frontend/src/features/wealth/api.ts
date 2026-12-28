import type { Transaction } from '@/features/ledger/api';
import { api, type Single } from '@/lib/api';
import type { Day } from '@/lib/dates';

export type InvestmentKind = 'land' | 'house' | 'car' | 'business' | 'shares' | 'other';
export type IncomeKind = 'salary' | 'income';

/** All amounts are minor units. */
export interface Held {
  account_id: string;
  name: string;
  amount: number;
}

/** One change of what is set aside, with the entry it came from. */
export interface Move {
  amount: number;
  occurred_at: string;
  account: { id: string; name: string };
  note: string;
  transaction: Transaction | null;
}

export interface Goal {
  id: string;
  name: string;
  target: number | null;
  target_on: Day | null;
  archived_at: string | null;
  held: number;
  accounts: Held[];
  /** By the salary rule. Null when it cannot be told. */
  finish_on: Day | null;
  moves?: Move[];
}

export interface Investment {
  id: string;
  title: string;
  kind: InvestmentKind;
  target: number | null;
  note: string;
  archived_at: string | null;
  paid_in: number;
  money_back: number;
  set_aside: number;
  accounts: Held[];
  /** The latest valuation, or what is still in it. */
  value: number;
  valued_on: Day | null;
  left: number | null;
  valuations?: { valued_on: Day; value: number }[];
  moves?: Move[];
}

export interface Debt {
  id: string;
  person: string;
  direction: 'lent' | 'borrowed';
  due_on: Day | null;
  note: string;
  archived_at: string | null;
  amount: number;
  repaid: number;
  outstanding: number;
}

export interface Step {
  goal_id: string | null;
  investment_id: string | null;
  name: string;
  mode: 'fixed' | 'percent';
  /** Minor units, or hundredths of a percent. */
  value: number;
}

export type Rules = Record<IncomeKind, Step[]>;

export interface MoveBody {
  client_id: string;
  account_id: string;
  /** Plus sets aside, minus releases. */
  amount: number;
}

export interface PaymentBody {
  client_id: string;
  amount: number;
  fee: number;
  account_id: string;
  /** It happened before the app was used, so no account changes. */
  before?: boolean;
  occurred_at: string;
  note: string;
}

export interface GoalBody {
  name: string;
  target: number;
  target_on: Day | '';
}

export interface InvestmentBody {
  title: string;
  kind: InvestmentKind;
  target: number;
  note: string;
}

export interface DebtBody {
  person: string;
  due_on: Day | '';
  note: string;
}

type New<Body> = Body & { client_id: string };
type Archive = { archived: boolean };

const data = async <T>(answer: Promise<Single<T>>) => (await answer).data;
const get = <T>(path: string, signal?: AbortSignal) => data(api<Single<T>>(path, { signal }));
const post = <T>(path: string, body: unknown) => data(api<Single<T>>(path, { method: 'POST', body }));
const patch = <T>(path: string, body: unknown) => data(api<Single<T>>(path, { method: 'PATCH', body }));

export const wealthApi = {
  goals: (signal?: AbortSignal) => get<Goal[]>('/goals', signal),
  goal: (id: string, signal?: AbortSignal) => get<Goal>(`/goals/${id}`, signal),
  addGoal: (body: New<GoalBody>) => post<Goal>('/goals', body),
  changeGoal: (id: string, body: GoalBody | Archive) => patch<Goal>(`/goals/${id}`, body),

  investments: (signal?: AbortSignal) => get<Investment[]>('/investments', signal),
  investment: (id: string, signal?: AbortSignal) => get<Investment>(`/investments/${id}`, signal),
  addInvestment: (body: New<InvestmentBody>) => post<Investment>('/investments', body),
  changeInvestment: (id: string, body: InvestmentBody | Archive) => patch<Investment>(`/investments/${id}`, body),
  value: (id: string, body: { valued_on: Day; value: number }) => post<Investment>(`/investments/${id}/valuations`, body),

  move: (kind: 'goals' | 'investments', id: string, body: MoveBody) => post<unknown>(`/${kind}/${id}/moves`, body),
  pay: (id: string, body: PaymentBody) => post<unknown>(`/investments/${id}/payments`, body),
  moneyBack: (id: string, body: PaymentBody) => post<unknown>(`/investments/${id}/returns`, body),

  debts: (signal?: AbortSignal) => get<Debt[]>('/debts', signal),
  addDebt: (body: New<DebtBody> & PaymentBody & Pick<Debt, 'direction'>) => post<Debt>('/debts', body),
  changeDebt: (id: string, body: DebtBody | Archive) => patch<Debt>(`/debts/${id}`, body),
  repay: (id: string, body: PaymentBody) => post<unknown>(`/debts/${id}/repayments`, body),

  rules: (signal?: AbortSignal) => get<Rules>('/distribution-rules', signal),
  setRules: (applies_to: IncomeKind, steps: Pick<Step, 'goal_id' | 'investment_id' | 'mode' | 'value'>[]) =>
    data(
      api<Single<Rules>>('/distribution-rules', {
        method: 'PUT',
        body: { applies_to, steps: steps.map(({ goal_id, investment_id, mode, value }) => ({ goal_id: goal_id ?? '', investment_id: investment_id ?? '', mode, value })) },
      }),
    ),
};
