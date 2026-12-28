import { today, type Day } from '@/lib/dates';
import { newId } from '@/lib/id';
import { fromMinor, moneyText, toMinor } from '@/lib/money';
import type { Account, EntryBody, EntryType, Transaction } from './api';
import { dayOf, momentFor } from './moments';

/** What the Add form holds. Amounts are the text that was typed. */
export interface Draft {
  clientId: string;
  type: EntryType | 'opening';
  amount: string;
  fee: string;
  account?: string;
  toAccount?: string;
  category?: string;
  day: Day;
  /** An exact moment, kept while the day stays the same. */
  moment?: string;
  payee: string;
  note: string;
  reference: string;
  toReference: string;
  /** The month of a planned bill or income that this entry settles. */
  plan?: { id: string; period: string; title: string; monthName: string; salary: boolean };
  /** The messages that told about this entry. */
  messageIds?: string[];
  /** Read from a photo. */
  source?: 'receipt';
  /** Shares that the person changed. Empty is switched off, missing follows the rule. */
  shares?: DraftShare[];
}

/** The part of an income that is set aside at once. */
export interface DraftShare {
  goal_id?: string;
  investment_id?: string;
  name: string;
  amount: string;
}

/** What the rule sets aside from an income. */
export type Propose = (amount: number, kind: 'salary' | 'income') => DraftShare[];

/** A planned salary, or an entry in the category that every person starts with. */
export const isSalary = (draft: Draft, categoryName?: string) => draft.plan?.salary ?? categoryName?.toLowerCase() === 'salary';

export type LastUsed = Partial<Record<EntryType, { account?: string; toAccount?: string; category?: string }>>;

export function newDraft(timeZone: string, start: Partial<Draft> = {}): Draft {
  return {
    clientId: newId(), type: 'expense', amount: '', fee: '', day: start.moment ? dayOf(start.moment, timeZone) : today(timeZone),
    payee: '', note: '', reference: '', toReference: '', ...start,
  };
}

/** A correction starts from what was recorded. */
export function draftFrom(entry: Transaction, timeZone: string): Draft {
  return newDraft(timeZone, {
    type: entry.type as Draft['type'],
    amount: fromMinor(entry.amount),
    fee: entry.fee ? fromMinor(entry.fee) : '',
    account: entry.account?.id,
    toAccount: entry.to_account?.id,
    category: entry.category?.id,
    moment: entry.occurred_at,
    payee: entry.payee,
    note: entry.note,
    reference: entry.reference,
    toReference: entry.to_reference,
  });
}

export const canCorrect = ({ type, voided_at }: Transaction) =>
  !voided_at && (type === 'expense' || type === 'income' || type === 'transfer' || type === 'opening');

/** Fills what the person did not choose with the last choice, then with the first account. */
export function withDefaults(draft: Draft, last: LastUsed, accounts: Account[], categories: string[]): Draft {
  if (draft.type === 'opening') return draft;
  const known = (id?: string) => (accounts.some((account) => account.id === id) ? id : undefined);
  const used = last[draft.type];
  const account = known(draft.account) ?? known(used?.account) ?? accounts[0]?.id;
  if (draft.type === 'transfer') {
    const other = [known(draft.toAccount), known(used?.toAccount), ...accounts.map(({ id }) => id)].find((id) => id && id !== account);
    return { ...draft, account, toAccount: other, category: undefined };
  }
  const category = [draft.category, used?.category].find((id) => id && categories.includes(id));
  return { ...draft, account, toAccount: undefined, category };
}

export type DraftErrors = Partial<Record<keyof EntryBody | 'form', string>>;

export function checkDraft(draft: Draft): DraftErrors {
  const errors: DraftErrors = {};
  if (toMinor(draft.amount) <= 0) errors.amount = 'Type the amount';
  if (!draft.account) errors.account_id = 'Choose an account';
  if (draft.type === 'transfer') {
    if (!draft.toAccount) errors.to_account_id = 'Choose an account';
    else if (draft.toAccount === draft.account) errors.to_account_id = 'Choose two different accounts';
  } else if (draft.type !== 'opening' && !draft.category) {
    errors.category_id = 'Choose a category';
  }
  return errors;
}

export function toBody(draft: Draft, timeZone: string, shares: DraftShare[] = []): EntryBody {
  const transfer = draft.type === 'transfer';
  const keepsMoment = draft.moment && dayOf(draft.moment, timeZone) === draft.day;
  return {
    client_id: draft.clientId,
    type: draft.type,
    amount: toMinor(draft.amount),
    fee: draft.type === 'expense' || transfer ? toMinor(draft.fee) : 0,
    account_id: draft.account ?? '',
    ...(transfer ? { to_account_id: draft.toAccount, to_reference: draft.toReference.trim() } : {}),
    ...(draft.type === 'expense' || draft.type === 'income' ? { category_id: draft.category } : {}),
    occurred_at: keepsMoment && draft.moment ? draft.moment : momentFor(draft.day, timeZone),
    payee: draft.payee.trim(),
    note: draft.note.trim(),
    reference: draft.reference.trim(),
    ...(draft.messageIds ? { message_ids: draft.messageIds, source: 'sms' as const } : draft.source ? { source: draft.source } : {}),
    ...(draft.plan ? { plan_item_id: draft.plan.id, period: draft.plan.period } : {}),
    ...(draft.type === 'income' && shares.length > 0
      ? { distribution: shares.filter(({ amount }) => toMinor(amount) > 0).map(({ goal_id, investment_id, amount }) => ({ goal_id, investment_id, amount: toMinor(amount) })) }
      : {}),
  };
}

/** "CRDB −100,500, M-Pesa +100,000, fee 500" */
export function transferPreview(draft: Draft, accounts: Account[]): string | undefined {
  const name = (id?: string) => accounts.find((account) => account.id === id)?.name;
  const [amount, fee, from, to] = [toMinor(draft.amount), toMinor(draft.fee), name(draft.account), name(draft.toAccount)];
  if (draft.type !== 'transfer' || amount <= 0 || !from || !to || from === to) return undefined;
  const parts = [`${from} ${moneyText(-amount - fee, { signed: true })}`, `${to} ${moneyText(amount, { signed: true })}`];
  return [...parts, ...(fee ? [`fee ${moneyText(fee)}`] : [])].join(', ');
}

/** The balance the paying account would have, when it falls below zero. */
export function belowZero(draft: Draft, accounts: Account[]): { name: string; balance: number } | undefined {
  const account = accounts.find(({ id }) => id === draft.account);
  if (!account || (draft.type !== 'expense' && draft.type !== 'transfer')) return undefined;
  const balance = account.balance - toMinor(draft.amount) - toMinor(draft.fee);
  return toMinor(draft.amount) > 0 && balance < 0 ? { name: account.name, balance } : undefined;
}

/** How much of the money set aside the entry would use, when free money is not enough. */
export function usesSetAside(draft: Draft, accounts: Account[]): { name: string; amount: number } | undefined {
  const account = accounts.find(({ id }) => id === draft.account);
  if (!account || account.set_aside <= 0 || (draft.type !== 'expense' && draft.type !== 'transfer') || belowZero(draft, accounts)) return undefined;
  const cost = toMinor(draft.amount) + toMinor(draft.fee);
  const missing = Math.min(cost, cost - account.free);
  return toMinor(draft.amount) > 0 && missing > 0 ? { name: account.name, amount: missing } : undefined;
}

/** The day an account began, when the entry is from before it. Its opening balance already counts that entry. */
export function beforeOpening(draft: Draft, openings: Transaction[], timeZone: string): { name: string; day: Day } | undefined {
  if (draft.type === 'opening') return undefined;
  for (const { account, occurred_at } of openings) {
    const day = dayOf(occurred_at, timeZone);
    if (account && (account.id === draft.account || account.id === draft.toAccount) && draft.day < day) return { name: account.name, day };
  }
  return undefined;
}

/** Up to `limit` different values, newest first. */
export function recent<T>(entries: Transaction[], read: (entry: Transaction) => T | undefined | '', limit: number): T[] {
  const found = new Set<T>();
  for (const entry of entries) {
    const value = read(entry);
    if (value) found.add(value);
    if (found.size === limit) break;
  }
  return [...found];
}
