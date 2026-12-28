import { api, type Page, type Single } from '@/lib/api';
import type { Day } from '@/lib/dates';

export type AccountKind = 'mobile' | 'bank' | 'cash';
/** What a person records. The system adds the other types itself. */
export type EntryType = 'expense' | 'income' | 'transfer';
export type TransactionType = EntryType | 'opening' | 'adjustment' | 'investment' | 'debt' | 'reversal';

/** All amounts are minor units. */
export interface Check {
  id: string;
  actual: number;
  balance: number;
  difference: number;
  checked_at: string;
}

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  provider: string;
  /** Last four digits of its number, or empty. */
  number_end: string;
  position: number;
  archived_at: string | null;
  balance: number;
  set_aside: number;
  free: number;
  last_check: Check | null;
}

export interface Category {
  id: string;
  name: string;
  direction: 'in' | 'out';
  is_daily: boolean;
  system: boolean;
  archived_at: string | null;
}

interface Named {
  id: string;
  name: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  occurred_at: string;
  amount: number;
  fee: number;
  /** To all accounts together, or to the account the list is limited to. */
  change: number;
  /** After this row. Only in the list of one account. */
  balance?: number;
  account: Named | null;
  to_account: Named | null;
  category: Named | null;
  payee: string;
  note: string;
  reference: string;
  to_reference: string;
  source: string;
  reverses_id: string | null;
  voided_at: string | null;
  created_at: string;
}

export interface TransactionPage extends Page<Transaction> {
  days: { on: Day; change: number }[];
}

export interface TransactionQuery {
  q?: string;
  account_id?: string;
  category_id?: string;
  investment_id?: string;
  debt_id?: string;
  type?: string;
  from?: Day;
  to?: Day;
  corrections?: boolean;
  limit?: number;
}

export interface NewAccount {
  client_id: string;
  name: string;
  kind: AccountKind;
  provider: string;
  number_end?: string;
  opening_balance: number;
}

export interface EntryBody {
  client_id: string;
  type: EntryType | 'opening';
  amount: number;
  fee: number;
  account_id: string;
  to_account_id?: string;
  category_id?: string;
  occurred_at: string;
  payee: string;
  note: string;
  reference: string;
  to_reference?: string;
  /** The messages that told about it. */
  message_ids?: string[];
  source?: 'sms' | 'import' | 'receipt';
  plan_item_id?: string;
  /** 2026-12 */
  period?: string;
  /** Only for income. Missing in a correction, the shares stay as they were. */
  distribution?: { goal_id?: string; investment_id?: string; amount: number }[];
}

const data = async <T>(answer: Promise<Single<T>>) => (await answer).data;

export const ledgerApi = {
  accounts: (signal?: AbortSignal) => data(api<Single<Account[]>>('/accounts', { signal })),
  addAccount: (body: NewAccount) => data(api<Single<Account>>('/accounts', { method: 'POST', body })),
  changeAccount: (id: string, body: { name?: string; number_end?: string; archived?: boolean }) =>
    data(api<Single<Account>>(`/accounts/${id}`, { method: 'PATCH', body })),
  check: (id: string, body: { client_id: string; actual: number }) =>
    data(api<Single<Check>>(`/accounts/${id}/checks`, { method: 'POST', body })),
  adjust: (id: string, client_id: string) =>
    data(api<Single<Transaction>>(`/accounts/${id}/checks/adjust`, { method: 'POST', body: { client_id } })),
  categories: (signal?: AbortSignal) => data(api<Single<Category[]>>('/categories', { signal })),
  transactions: (query: TransactionQuery, page: number, signal?: AbortSignal) =>
    api<TransactionPage>('/transactions', { query: { ...query, page }, signal }),
  record: (body: EntryBody) => data(api<Single<Transaction>>('/transactions', { method: 'POST', body })),
  correct: (id: string, body: EntryBody) => data(api<Single<Transaction>>(`/transactions/${id}`, { method: 'PUT', body })),
  cancel: (id: string, client_id: string) =>
    data(api<Single<Transaction>>(`/transactions/${id}/void`, { method: 'POST', body: { client_id } })),
};
