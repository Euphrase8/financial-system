import type { Account, Category, Transaction } from './api';

/** Records for tests. */
export const account = (values: Partial<Account> = {}): Account => ({
  id: 'crdb', name: 'CRDB', kind: 'bank', provider: 'crdb', number_end: '', position: 1, archived_at: null,
  balance: 50_000_000, set_aside: 0, free: 50_000_000, last_check: null, ...values,
});

export const category = (values: Partial<Category> = {}): Category => ({
  id: 'food', name: 'Food', direction: 'out', is_daily: true, system: false, archived_at: null, ...values,
});

export const entry = (values: Partial<Transaction> = {}): Transaction => ({
  id: 't1', type: 'expense', occurred_at: '2026-12-20T09:00:00Z', amount: 1_500_000, fee: 0, change: -1_500_000,
  account: { id: 'crdb', name: 'CRDB' }, to_account: null, category: { id: 'food', name: 'Food' }, payee: '', note: '',
  reference: '', to_reference: '', source: 'manual', reverses_id: null, voided_at: null, created_at: '2026-12-20T09:00:00Z', ...values,
});
