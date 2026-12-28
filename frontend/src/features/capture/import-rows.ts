import type { Account, Category, EntryBody } from '@/features/ledger/api';
import type { Option } from '@/components/ui/Select';
import type { Columns, ImportAnswer, ImportRow } from './api';

/** What happens to a row: nothing, a category, a transfer with an account, or one transfer with the entry that exists. */
export type Choice = 'leave' | 'merge' | `category:${string}` | `account:${string}`;

export type Choices = Record<number, Choice>;

const byName = (categories: Category[], direction: 'in' | 'out', name: string) =>
  categories.find((category) => category.direction === direction && category.name === name)?.id;

/** New rows are ready to import. A row that may be recorded waits for the person. */
export function firstChoice(row: ImportRow, categories: Category[]): Choice {
  if (row.kind !== 'new') return 'leave';
  const known = categories.some(({ id }) => id === row.category_id) ? row.category_id : undefined;
  const id = known ?? (row.amount > 0 ? byName(categories, 'in', 'Other income') : byName(categories, 'out', 'Other'));
  return id ? `category:${id}` : 'leave';
}

export function optionsFor(row: ImportRow, accountId: string, accounts: Account[], categories: Category[]): Option[] {
  const direction = row.amount > 0 ? 'in' : 'out';
  return [
    { value: 'leave', label: row.kind === 'same' ? 'Same entry' : 'Leave out' },
    ...(row.kind === 'transfer' ? [{ value: 'merge', label: `One transfer with ${row.transaction?.account?.name ?? 'the other account'}` }] : []),
    ...categories.filter((category) => category.direction === direction).map(({ id, name }) => ({ value: `category:${id}`, label: name, group: 'Category' })),
    ...accounts.filter(({ id }) => id !== accountId).map(({ id, name }) => ({ value: `account:${id}`, label: name, group: direction === 'in' ? 'Transfer from' : 'Transfer to' })),
  ];
}

/** One chosen row as an entry. `clientId` stays the same for every try. */
export function rowBody(row: ImportRow, choice: Choice, accountId: string, clientId: string): (EntryBody & { line: number; corrects?: string }) | undefined {
  if (choice === 'leave') return undefined;
  const arrives = row.amount > 0;
  const base = {
    line: row.line, client_id: clientId, amount: Math.abs(row.amount), fee: 0, account_id: accountId,
    occurred_at: row.occurred_at, payee: row.details, note: '', reference: row.reference, source: 'import' as const,
  };
  if (choice === 'merge') {
    const other = row.transaction;
    if (!other?.account) return undefined;
    return {
      ...base, type: 'transfer', corrects: other.id, amount: other.amount, fee: arrives ? other.fee : 0, payee: '', note: other.note,
      occurred_at: arrives ? other.occurred_at : row.occurred_at,
      account_id: arrives ? other.account.id : accountId, to_account_id: arrives ? accountId : other.account.id,
      reference: arrives ? other.reference : row.reference, to_reference: arrives ? row.reference : other.reference,
    };
  }
  const id = choice.slice(choice.indexOf(':') + 1);
  if (choice.startsWith('category:')) return { ...base, type: arrives ? 'income' : 'expense', category_id: id };
  return {
    ...base, type: 'transfer', payee: '', note: row.details, account_id: arrives ? id : accountId, to_account_id: arrives ? accountId : id,
    reference: arrives ? '' : row.reference, to_reference: arrives ? row.reference : '',
  };
}

/** Clear enough to read the rows. */
export const isComplete = (columns: Columns) => columns.date >= 0 && (columns.amount >= 0 || (columns.debit >= 0 && columns.credit >= 0));

interface Remembered {
  headings: string[];
  columns: Columns;
}

/** Only headings and places are kept on this device, never an amount. */
const place = (accountId: string) => `import-columns:${accountId}`;

export function remember(accountId: string, { headings, columns }: Pick<ImportAnswer, 'headings' | 'columns'>) {
  try {
    localStorage.setItem(place(accountId), JSON.stringify({ headings, columns }));
  } catch {
    // Without storage the person names the columns again.
  }
}

export function remembered(accountId: string): Remembered | undefined {
  try {
    return (JSON.parse(localStorage.getItem(place(accountId)) ?? 'null') as Remembered | null) ?? undefined;
  } catch {
    return undefined;
  }
}
