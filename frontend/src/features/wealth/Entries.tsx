import { EmptyState, ErrorState, LoadingState } from '@/components/shared/States';
import { EntryList } from '@/features/ledger/EntryList';
import { useTransactions } from '@/features/ledger/queries';

/** Every entry of one investment or one debt. */
export function Entries({ query, empty }: { query: { investment_id?: string; debt_id?: string }; empty: string }) {
  const list = useTransactions(query);
  const pages = list.data?.pages ?? [];
  if (list.isPending) return <LoadingState label="Loading payments" rows={4} />;
  if (pages.length === 0) return <ErrorState message={list.error?.message ?? ''} onRetry={() => void list.refetch()} />;
  if (pages[0]?.total === 0) return <EmptyState art="activity" title={empty} />;
  return <EntryList pages={pages} more={list.hasNextPage ? { load: () => void list.fetchNextPage(), loading: list.isFetchingNextPage } : undefined} />;
}
