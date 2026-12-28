import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { useParts } from '@/components/shared/PageParts';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/States';
import { DateRangePicker } from '@/components/ui/DatePicker';
import { FormField } from '@/components/ui/FormField';
import { Select, type Option } from '@/components/ui/Select';
import { useMe } from '@/features/identity/queries';
import { accountIcon } from '@/features/ledger/kinds';
import { useAccounts } from '@/features/ledger/queries';
import { useDebts, useGoals, useInvestments } from '@/features/wealth/queries';
import { cn } from '@/lib/cn';
import { today } from '@/lib/dates';
import { useDesk } from '@/lib/use-wide';
import { statementsApi, type StatementQuery, type StatementType } from './api';
import { ExportSheet } from './ExportSheet';
import { ReportView } from './ReportView';
import { ShareMenu } from './ShareMenu';
import { isType, periodNames, periodOf, statementTypes, type PeriodName } from './statements';

/** What a statement can be about. An empty value means all of them. */
function useSubjects(type: StatementType): { label: string; options: Option[] } | undefined {
  const accounts = useAccounts().data ?? [];
  const investments = useInvestments().data ?? [];
  const goals = useGoals().data ?? [];
  const debts = useDebts().data ?? [];
  switch (type) {
    case 'account':
      return { label: 'Account', options: accounts.map(({ id, name, kind }) => ({ value: id, label: name, icon: accountIcon[kind] })) };
    case 'investment':
      return { label: 'Title', options: investments.map(({ id, title }) => ({ value: id, label: title })) };
    case 'akiba':
      return { label: 'Goal', options: goals.map(({ id, name }) => ({ value: id, label: name })) };
    case 'debts':
      return { label: 'Person', options: debts.map(({ id, person }) => ({ value: id, label: person })) };
    default:
      return undefined;
  }
}

/** Every choice lives in the address, so a statement can be opened again. */
export function StatementsPage() {
  const me = useMe();
  const desk = useDesk();
  const now = today(me.time_zone);
  const [params, setParams] = useSearchParams();
  const asked = params.get('type');
  const type: StatementType = isType(asked) ? asked : 'account';
  const period = (periodNames.find(({ value }) => value === params.get('period'))?.value ?? 'this-month') as PeriodName;
  const month = periodOf('this-month', now);
  const days = period === 'custom' ? { from: params.get('from') ?? month.from, to: params.get('to') ?? now } : periodOf(period, now);
  const subjects = useSubjects(type);
  const id = params.get('id') ?? (type === 'account' ? subjects?.options[0]?.value : undefined);
  const query: StatementQuery = { type, id, ...days };
  const accounts = useAccounts();
  const ready = type !== 'account' || id !== undefined;
  const report = useQuery({
    // Below the ledger, so every entry refreshes it.
    queryKey: ['ledger', 'statement', query],
    queryFn: ({ signal }) => statementsApi.preview(query, signal),
    enabled: ready,
    placeholderData: keepPreviousData,
  });

  const { bar, only } = useParts([{ value: 'statement', label: 'Statement' }, { value: 'options', label: 'Options' }], 'statement');
  const change = (next: Record<string, string | undefined>) => {
    const all: Record<string, string | undefined> = { ...Object.fromEntries(params), ...next };
    setParams(Object.fromEntries(Object.entries(all).filter((entry): entry is [string, string] => Boolean(entry[1]))), { replace: true });
  };
  // The answer to another type has other columns, so only the same type may wait on screen.
  const shown = report.data?.type === type ? report.data : undefined;

  return (
    <>
      <PageHeader title="Statements" actions={ready && desk && <ShareMenu query={query} />} />
      {bar}
      <div className={cn('grid gap-5 px-4 py-6 sm:px-6 lg:grid-cols-4 lg:gap-4 lg:border-b lg:border-line lg:py-5', only('options'))}>
        <FormField label="Statement">
          {(control) => <Select {...control} options={statementTypes} value={type} onChange={(next) => change({ type: next, id: undefined })} />}
        </FormField>
        {subjects && (
          <FormField label={subjects.label}>
            {(control) => <Select {...control} clearable={type !== 'account'} placeholder="All" options={subjects.options} value={id} onChange={(next) => change({ id: next })} />}
          </FormField>
        )}
        <FormField label="Period">
          {(control) => <Select {...control} options={periodNames} value={period} onChange={(next) => change({ period: next, ...(next === 'custom' ? days : { from: undefined, to: undefined }) })} />}
        </FormField>
        {period === 'custom' && (
          <FormField label="Days">
            {(control) => <DateRangePicker {...control} timeZone={me.time_zone} value={days} onChange={(next) => next && change({ ...next })} />}
          </FormField>
        )}
      </div>
      <div className={only('statement')}>
        {report.isPending && ready && <LoadingState label="Loading statement" rows={8} />}
        {report.isError && !shown && <ErrorState message={report.error.message} onRetry={() => void report.refetch()} />}
        {shown && <ReportView report={shown} action={ready && !desk && <ExportSheet query={query} title={shown.title} />} />}
        {!ready && (accounts.isPending ? <LoadingState label="Loading accounts" rows={8} /> : <EmptyState art="activity" title="No accounts yet" />)}
      </div>
    </>
  );
}
