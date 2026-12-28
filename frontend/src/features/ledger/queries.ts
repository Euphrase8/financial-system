import { infiniteQueryOptions, queryOptions, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { orKept } from '@/lib/device';
import { ledgerApi, type TransactionQuery } from './api';

/** Everything here changes together, because every balance is a sum of entries. */
const root = ['ledger'] as const;

const accountsQuery = queryOptions({ queryKey: [...root, 'accounts'], queryFn: ({ signal }) => orKept('accounts', () => ledgerApi.accounts(signal)) });
const categoriesQuery = queryOptions({ queryKey: [...root, 'categories'], queryFn: ({ signal }) => orKept('categories', () => ledgerApi.categories(signal)) });
const transactionsQuery = (query: TransactionQuery) =>
  infiniteQueryOptions({
    queryKey: [...root, 'transactions', query],
    queryFn: ({ pageParam, signal }) => ledgerApi.transactions(query, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: ({ page, limit, total }) => (page * limit < total ? page + 1 : undefined),
  });

export const useAccounts = () => useQuery(accountsQuery);
export const useCategories = () => useQuery(categoriesQuery);
/** Keeps the old rows in view while a new search or filter loads. */
export const useTransactions = (query: TransactionQuery) => useInfiniteQuery({ ...transactionsQuery(query), placeholderData: (previous) => previous });

/** Any write of the ledger. All balances and lists load again before it counts as done. */
export function useLedgerWrite<Input, Output>(write: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: write, onSuccess: () => client.invalidateQueries({ queryKey: root }) });
}
