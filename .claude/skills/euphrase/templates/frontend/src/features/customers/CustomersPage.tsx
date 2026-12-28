import { useSearchParams } from 'react-router-dom';
import { DataTable, type Column } from '@/components/shared/DataTable';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { StatusText } from '@/components/shared/StatusText';
import { Button } from '@/components/ui/Button';
import { SearchBar } from '@/components/ui/SearchBar';
import { createFormatters } from '@/lib/format';
import { useCustomers, type Customer } from './api';

const LIMIT = 20;
const format = createFormatters({ locale: 'en-GB', currency: 'USD', timeZone: 'UTC' });

const columns: Column<Customer>[] = [
  { id: 'name', header: 'Name', cell: (row) => row.name, sortable: true },
  { id: 'email', header: 'Email', cell: (row) => row.email, priority: 2 },
  { id: 'status', header: 'Status', cell: (row) => <StatusText status={row.status} /> },
  {
    id: 'created_at',
    header: 'Created',
    cell: (row) => format.date(row.created_at),
    sortable: true,
    priority: 3,
  },
];

/** Reference list page: state in the URL, server paging, every data state. */
export function CustomersPage() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const sort = params.get('sort') ?? '-created_at';
  const q = params.get('q') ?? '';
  const { data, error, isFetching, refetch } = useCustomers({ page, limit: LIMIT, sort, q });

  const update = (changes: Record<string, string>) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    });

  return (
    <>
      <PageHeader title="Customers" />
      <div className="border-b border-line px-4 py-3 sm:px-6">
        <SearchBar label="Search customers" value={q} loading={isFetching && !!data} onSearch={(value) => update({ q: value, page: '' })} />
      </div>
      <DataTable
        label="customers"
        columns={columns}
        rows={data?.data}
        rowKey={(row) => row.id}
        sort={sort}
        onSortChange={(value) => update({ sort: value, page: '' })}
        refreshing={isFetching && !!data}
        error={error?.message}
        onRetry={() => void refetch()}
        emptyTitle={q ? 'No matching customers' : 'No customers yet'}
        emptyAction={q ? <Button onClick={() => update({ q: '', page: '' })}>Clear search</Button> : undefined}
        footer={
          data && (
            <Pagination
              page={page}
              limit={LIMIT}
              total={data.total}
              onPageChange={(value) => update({ page: String(value) })}
            />
          )
        }
      />
    </>
  );
}
