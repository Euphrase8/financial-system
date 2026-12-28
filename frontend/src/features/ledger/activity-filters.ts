import type { FilterField, Filters } from '@/components/table/Filters';
import type { TransactionQuery } from './api';
import { typeName } from './kinds';
import { useAccounts, useCategories } from './queries';

/** Only types that can exist now. Investments and debts join with Module 05. */
export const typeOptions = (['expense', 'income', 'transfer', 'opening', 'adjustment'] as const).map((type) => ({ value: type, label: typeName[type] }));

export function useFilterFields(): FilterField[] {
  const accounts = useAccounts().data ?? [];
  const categories = useCategories().data ?? [];
  return [
    { id: 'type', label: 'Type', kind: 'options', options: typeOptions },
    { id: 'account_id', label: 'Account', kind: 'options', options: accounts.map(({ id, name }) => ({ value: id, label: name })) },
    { id: 'category_id', label: 'Category', kind: 'options', options: categories.map(({ id, name }) => ({ value: id, label: name })) },
    { id: 'period', label: 'Date', kind: 'period' },
    { id: 'corrections', label: 'Showing', kind: 'options', options: [{ value: 'true', label: 'Corrections' }] },
  ];
}

/** The filters in use, in the form that `ActiveFilters` shows. */
export function toChips({ type, account_id, category_id, from, to, corrections }: TransactionQuery): Filters {
  return {
    ...(type && { type: [type] }),
    ...(account_id && { account_id: [account_id] }),
    ...(category_id && { category_id: [category_id] }),
    ...(from && to && { period: { from, to } }),
    ...(corrections && { corrections: ['true'] }),
  };
}

export function fromChips(chips: Filters): TransactionQuery {
  const one = (id: string) => (Array.isArray(chips[id]) ? chips[id][0] : undefined);
  const period = chips.period && 'from' in chips.period ? chips.period : undefined;
  return {
    type: one('type'),
    account_id: one('account_id'),
    category_id: one('category_id'),
    from: period?.from,
    to: period?.to,
    corrections: one('corrections') === 'true' || undefined,
  };
}
