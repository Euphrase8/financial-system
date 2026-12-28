import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { DetailList } from '@/components/record/RecordLayout';
import { ChangeList } from '@/components/record/Timeline';
import { DataTable, type Column } from '@/components/shared/DataTable';
import { Pagination } from '@/components/shared/Pagination';
import { StatusText } from '@/components/shared/StatusText';
import { Button } from '@/components/ui/Button';
import { DateRangePicker, type DayRange } from '@/components/ui/DatePicker';
import { SearchBar } from '@/components/ui/SearchBar';
import { SidePanel } from '@/components/ui/SidePanel';
import type { Formatters } from '@/lib/format';
import { message, type AdminApi, type AuditEntry } from './api';

interface AuditPageProps {
  api: AdminApi;
  format: Formatters;
  timeZone?: string;
}

/** Read only. Nobody can edit or delete an entry, administrators included. */
export function AuditPage({ api, format, timeZone }: AuditPageProps) {
  const [q, setQ] = useState('');
  const [period, setPeriod] = useState<DayRange>();
  const [page, setPage] = useState(1);
  const [entry, setEntry] = useState<AuditEntry>();
  const [open, setOpen] = useState(false);
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'audit', q, period, page],
    queryFn: () => api.audit({ q, from: period?.from, to: period?.to, page }),
    placeholderData: keepPreviousData,
  });

  const columns: Column<AuditEntry>[] = [
    {
      id: 'at',
      header: 'Time',
      priority: 2,
      cell: (row) => <span className="whitespace-nowrap text-muted tabular-nums">{format.dateTime(row.at)}</span>,
    },
    { id: 'actor', header: 'Person', cell: (row) => row.actor },
    {
      id: 'action',
      header: 'Action',
      cell: (row) => (
        <button
          type="button"
          onClick={() => {
            setEntry(row);
            setOpen(true);
          }}
          className="min-h-10 text-left font-medium hover:text-accent"
        >
          {row.action}
        </button>
      ),
    },
    { id: 'record', header: 'Record', priority: 3, cell: (row) => row.record },
    { id: 'result', header: 'Result', priority: 2, cell: (row) => <StatusText status={row.result} /> },
  ];

  const reset = () => {
    setQ('');
    setPeriod(undefined);
    setPage(1);
  };

  return (
    <div className="-mx-4 -mt-4 sm:-mx-6 sm:-mt-6">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 sm:px-6">
        <SearchBar
          label="Search the audit log"
          value={q}
          loading={isFetching && !!data}
          onSearch={(value) => {
            setQ(value);
            setPage(1);
          }}
        />
        <DateRangePicker
          aria-label="Period"
          placeholder="Any time"
          clearable
          timeZone={timeZone}
          value={period}
          onChange={(value) => {
            setPeriod(value);
            setPage(1);
          }}
          className="sm:w-64"
        />
      </div>
      <DataTable
        label="audit entries"
        columns={columns}
        rows={data?.data}
        rowKey={(row) => row.id}
        refreshing={isFetching && !!data}
        error={error ? message(error) : undefined}
        onRetry={() => void refetch()}
        emptyTitle={q || period ? 'No matching entries' : 'Nothing recorded yet'}
        emptyAction={q || period ? <Button onClick={reset}>Clear filters</Button> : undefined}
        footer={data && <Pagination page={data.page} limit={data.limit} total={data.total} onPageChange={setPage} />}
      />
      <SidePanel open={open} onOpenChange={setOpen} title={entry?.action ?? ''}>
        {entry && (
          <div className="grid gap-8">
            <DetailList
              items={[
                { label: 'Person', value: entry.actor },
                { label: 'Time', value: format.dateTime(entry.at) },
                { label: 'Record', value: entry.record },
                { label: 'Result', value: <StatusText status={entry.result} /> },
                { label: 'IP address', value: entry.ip },
              ]}
            />
            {entry.changes.length > 0 && (
              <section>
                <h3 className="font-semibold">What changed</h3>
                <ChangeList changes={entry.changes} />
              </section>
            )}
          </div>
        )}
      </SidePanel>
    </div>
  );
}
