import { useState } from 'react';
import { ColumnChart } from '@/components/charts/ColumnChart';
import { ErrorState, LoadingState } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { useAction } from '@/components/ui/use-action';
import { messageFor } from '@/features/auth/api';
import { identityApi } from '@/features/identity/api';
import { meQuery, useMe } from '@/features/identity/queries';
import { useLedgerWrite } from '@/features/ledger/queries';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatDay } from '@/lib/dates';
import { fromMinor, moneyText, toMinor } from '@/lib/money';
import { useQueryClient } from '@tanstack/react-query';
import type { Daily } from './api';
import { useDaily } from './queries';

const compact = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 });

/** Ordinary spending against the limit. Bills that were paid from the plan are not in it. */
export function DailyUse() {
  const { data, error, refetch } = useDaily();
  const [editing, setEditing] = useState(false);
  return (
    <section aria-label="Daily use" className="border-t border-line px-4 py-6 sm:px-6 lg:border-t-0">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-semibold">Daily use</h2>
        {data && (
          <Button variant="ghost" className="-mr-3 text-accent" onClick={() => setEditing(true)}>
            {data.limit > 0 ? 'Change limit' : 'Set a limit'}
          </Button>
        )}
      </div>
      {!data && !error && <LoadingState label="Loading daily use" rows={3} />}
      {!data && error && <ErrorState message={error.message} onRetry={() => void refetch()} />}
      {data && <Figures daily={data} />}
      <Dialog open={editing} onOpenChange={setEditing} title="Daily limit">
        <LimitForm onDone={() => setEditing(false)} />
      </Dialog>
    </section>
  );
}

function Figures({ daily: { limit, spent_today, left_today, average, days } }: { daily: Daily }) {
  const over = left_today !== null && left_today < 0;
  const facts: [string, string][] = [
    ['Spent today', moneyText(spent_today)],
    ['Limit', limit > 0 ? moneyText(limit) : 'Not set'],
    ['Average day', average === null ? 'From tomorrow' : moneyText(Math.round(average / 100) * 100)],
  ];
  return (
    <>
      {left_today !== null && (
        <p className={cn('mt-3 text-2xl font-semibold tracking-tight tabular-nums', over && 'text-danger')}>
          {moneyText(Math.abs(left_today))} <span className="text-sm font-normal tracking-normal text-muted">{over ? 'over the limit today' : 'left today'}</span>
        </p>
      )}
      <dl className="mt-5 grid grid-cols-3 gap-4 border-y border-line py-4">
        {facts.map(([name, value]) => (
          <div key={name} className="min-w-0">
            <dt className="text-[13px] text-muted">{name}</dt>
            <dd className="mt-1 font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-6 mb-4 text-[13px] text-muted">Last 14 days</h3>
      <ColumnChart
        label="Spent on each of the last 14 days"
        labels={days.map(({ on }) => formatDay(on, 'en-GB', { day: 'numeric', month: 'short' }))}
        series={[{ name: 'spent', color: 'var(--chart-1)', values: days.map(({ spent }) => spent / 100) }]}
        format={(value) => moneyText(Math.round(value * 100))}
        formatAxis={(value) => compact.format(value)}
        height={200}
      />
    </>
  );
}

function LimitForm({ onDone }: { onDone: () => void }) {
  const me = useMe();
  const client = useQueryClient();
  const [limit, setLimit] = useState(fromMinor(me.daily_limit));
  const [error, setError] = useState<string>();
  const save = useLedgerWrite(() => identityApi.update({ daily_limit: toMinor(limit) }));
  const { state, run } = useAction(async () => client.setQueryData(meQuery.queryKey, await save.mutateAsync(undefined)), {
    holdMs: 700,
    onDone,
    onError: (reason) => setError((reason instanceof ApiError && reason.fields.daily_limit) || messageFor(reason)),
  });
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        setError(undefined);
        void run();
      }}
    >
      <FormField label="For an ordinary day" hint="Food, transport and other daily categories" error={error}>
        {(control) => <MoneyInput {...control} currency={me.currency} value={limit} onChange={setLimit} />}
      </FormField>
      <Button type="submit" variant="primary" state={state} loadingText="Saving" successText="Saved" className="justify-self-end">
        Save
      </Button>
    </form>
  );
}
