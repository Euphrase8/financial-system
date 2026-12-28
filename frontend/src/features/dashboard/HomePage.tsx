import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Dashboard } from '@/components/charts/Dashboard';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState, LoadingState } from '@/components/shared/States';
import { IconButton } from '@/components/ui/IconButton';
import { Segmented } from '@/components/ui/Segmented';
import { cn } from '@/lib/cn';
import { setAmountsHidden, useAmountsHidden } from '@/lib/privacy';
import { useDesk } from '@/lib/use-wide';
import { isPeriod, periods } from './analytics';
import { BalancePanel, FlowPanel, SpendingPanel } from './AnalyticsPanels';
import { homeApi, type Home, type Period } from './api';
import { Bills, FreeToSpend, NextStepLine, WaitingMessages, Warnings } from './now';
import { AccountLines, WealthLines } from './overview';
import { PhoneHome, PhoneTop } from './PhoneHome';

export function HomePage() {
  // Below the ledger, so every entry refreshes it.
  const { data, error, refetch } = useQuery({ queryKey: ['ledger', 'home'], queryFn: ({ signal }) => homeApi.home(signal) });
  const hidden = useAmountsHidden();
  const desk = useDesk();
  const charts = useSearchParams()[0].get('view') === 'charts';
  const eye = <IconButton icon={hidden ? EyeOff : Eye} label={hidden ? 'Show amounts' : 'Hide amounts'} aria-pressed={hidden} onClick={() => setAmountsHidden(!hidden)} />;
  if (!desk && charts) {
    return (
      <>
        <PageHeader title="Charts" trail={[{ label: 'Home', to: '/' }]} actions={eye} />
        <Trends />
      </>
    );
  }
  return (
    <>
      {desk ? <PageHeader title="Home" back={null} actions={eye} /> : <PhoneTop home={data} />}
      {!data && !error && <LoadingState label="Loading home" rows={8} />}
      {!data && error && <ErrorState message={error.message} onRetry={() => void refetch()} />}
      {data && (desk ? <Figures home={data} /> : <PhoneHome home={data} />)}
    </>
  );
}

function Figures({ home }: { home: Home }) {
  // The bills stand beside the leading figure. Without any, the accounts take their place.
  const hasBills = home.bills.length > 0 || home.payday !== null;
  const hasAccounts = home.accounts.length > 0;
  return (
    <>
      <Dashboard>
        <Cell className={hasBills || hasAccounts ? '@3xl:col-span-8' : '@3xl:col-span-12'}>
          <FreeToSpend home={home} />
          <NextStepLine step={home.next_step} />
          <WaitingMessages />
          <Warnings list={home.warnings} />
        </Cell>
        {hasBills && (
          <Cell className="@3xl:col-span-4">
            <Bills home={home} />
          </Cell>
        )}
        {!hasBills && hasAccounts && (
          <Cell className="@3xl:col-span-4">
            <AccountLines home={home} />
          </Cell>
        )}
      </Dashboard>
      {hasAccounts && <Trends aside={hasBills && <AccountLines home={home} />} />}
      <WealthLines home={home} />
    </>
  );
}

function Cell({ className, children }: { className: string; children: ReactNode }) {
  return <div className={cn('min-w-0 bg-canvas', className)}>{children}</div>;
}

/** One period for every chart below it. */
function Trends({ aside }: { aside?: ReactNode }) {
  const [params, setParams] = useSearchParams();
  const asked = params.get('period');
  const period = isPeriod(asked) ? asked : '4w';
  const { data, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['ledger', 'analytics', period],
    queryFn: async ({ signal }) => ({ period, ...(await homeApi.analytics(period, signal)) }),
    placeholderData: keepPreviousData,
  });
  const change = (next: Period) =>
    setParams((now) => {
      const all = new URLSearchParams(now);
      all.set('period', next);
      return all;
    }, { replace: true });
  const panel = { data, error: data ? undefined : error?.message, onRetry: () => void refetch() };
  return (
    <section aria-label="Analytics">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-2.5 sm:px-6">
        <h2 className="font-semibold">Analytics</h2>
        <Segmented label="Period" options={periods} value={period} onChange={change} />
      </div>
      <Dashboard refreshing={isPlaceholderData}>
        <BalancePanel {...panel} />
        <SpendingPanel {...panel} />
        <FlowPanel {...panel} period={data?.period ?? period} span={aside ? 8 : 12} />
        {aside && <Cell className="@3xl:col-span-4">{aside}</Cell>}
      </Dashboard>
    </section>
  );
}
