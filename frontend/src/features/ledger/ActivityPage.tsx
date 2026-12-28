import { Camera, MessageSquareText, ReceiptText } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/States';
import { ActiveFilters } from '@/components/table/Filters';
import { Button } from '@/components/ui/Button';
import { SearchBar } from '@/components/ui/SearchBar';
import { useMe } from '@/features/identity/queries';
import type { TransactionQuery } from './api';
import { ActivityFilters } from './ActivityFilters';
import { fromChips, toChips, useFilterFields } from './activity-filters';
import { useEntries } from './entry-context';
import { EntryList } from './EntryList';
import { useTransactions } from './queries';
import { WaitingEntries } from './WaitingEntries';

const names = ['q', 'account_id', 'category_id', 'type', 'from', 'to'] as const;

/** Search and filters live in the address, so links and Back restore them. */
export function ActivityPage() {
  const me = useMe();
  const { add } = useEntries();
  const [params, setParams] = useSearchParams();
  const query: TransactionQuery = { corrections: params.get('corrections') === 'true' || undefined };
  for (const name of names) query[name] = params.get(name) ?? undefined;
  const fields = useFilterFields();
  const list = useTransactions(query);

  const change = (next: TransactionQuery) => {
    const kept = Object.entries(next).filter(([, value]) => value !== undefined && value !== '' && value !== false);
    setParams(Object.fromEntries(kept.map(([name, value]) => [name, String(value)])), { replace: true });
  };
  const narrowed = Object.values(query).some(Boolean);
  const pages = list.data?.pages ?? [];
  const empty = pages[0]?.total === 0;

  return (
    <>
      <PageHeader
        title="Activity"
        actions={
          <>
            <Link to="/receipt" aria-label="Receipt" title="Receipt" className="grid size-11 shrink-0 place-items-center rounded-md text-muted transition-colors hover:text-ink sm:size-9">
              <Camera aria-hidden size={18} strokeWidth={1.75} />
            </Link>
            <Link to="/capture" aria-label="Messages" title="Messages" className="grid size-11 shrink-0 place-items-center rounded-md text-muted transition-colors hover:text-ink sm:size-9">
              <MessageSquareText aria-hidden size={18} strokeWidth={1.75} />
            </Link>
            <SearchBar
              label="Search entries"
              value={query.q ?? ''}
              loading={list.isPlaceholderData}
              onSearch={(q) => change({ ...query, q })}
              className="w-32 sm:w-64"
            />
            <ActivityFilters value={query} onChange={change} timeZone={me.time_zone} />
          </>
        }
      />
      <WaitingEntries />
      <ActiveFilters fields={fields} value={toChips(query)} onChange={(chips) => change({ q: query.q, ...fromChips(chips) })} />
      {list.isPending && <LoadingState label="Loading entries" rows={8} />}
      {list.isError && pages.length === 0 && <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />}
      {empty && narrowed && (
        <EmptyState art="search" title="Nothing matches" action={<Button onClick={() => change({})}>Clear search and filters</Button>} />
      )}
      {empty && !narrowed && (
        <EmptyState
          art="activity"
          title="No entries yet"
          action={
            <Button variant="primary" icon={ReceiptText} onClick={() => add()}>
              Add the first entry
            </Button>
          }
        />
      )}
      {!empty && pages.length > 0 && (
        <EntryList pages={pages} more={list.hasNextPage ? { load: () => void list.fetchNextPage(), loading: list.isFetchingNextPage } : undefined} />
      )}
    </>
  );
}
