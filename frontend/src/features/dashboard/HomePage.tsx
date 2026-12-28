import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Eye, EyeOff, FileText, Settings, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Dashboard } from '@/components/charts/Dashboard';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState, LoadingState } from '@/components/shared/States';
import { IconButton } from '@/components/ui/IconButton';
import { Segmented } from '@/components/ui/Segmented';
import { cn } from '@/lib/cn';
import { setAmountsHidden, useAmountsHidden } from '@/lib/privacy';
import { isPeriod, periods } from './analytics';
import { BalancePanel, FlowPanel, SpendingPanel } from './AnalyticsPanels';
import { homeApi, type Home } from './api';
import { Bills, FreeToSpend, NextStepLine, WaitingMessages, Warnings } from './now';
import { AccountLines, WealthLines } from './overview';

export function HomePage() {
  // Below the ledger, so every entry refreshes it.
  const { data, error, refetch } = useQuery({ queryKey: ['ledger', 'home'], queryFn: ({ signal }) => homeApi.home(signal) });
  const hidden = useAmountsHidden();
  return (
    <>
      <PageHeader
        title="Home"
        actions={
          <>
            <IconButton icon={hidden ? EyeOff : Eye} label={hidden ? 'Show amounts' : 'Hide amounts'} aria-pressed={hidden} onClick={() => setAmountsHidden(!hidden)} />
            <HeaderLink to="/statements" label="Statements" icon={FileText} />
            <HeaderLink to="/settings" label="Settings" icon={Settings} />
          </>
        }
      />
      {!data && !error && <LoadingState label="Loading home" rows={8} />}
      {!data && error && <ErrorState message={error.message} onRetry={() => void refetch()} />}
      {data && <Figures home={data} />}
    </>
  );
}

/** Pages that the bottom bar has no room for. */
function HeaderLink({ to, label, icon: Icon }: { to: string; label: string; icon: LucideIcon }) {
  return (
    <Link to={to} aria-label={label} className="grid size-11 place-items-center rounded-md text-muted transition-colors hover:text-ink lg:hidden">
      <Icon aria-hidden size={18} strokeWidth={1.75} />
    </Link>
  );
}

function Figures({ home }: { home: Home }) {
  // The bills stand beside the leading figure. Without any, the accounts take their place.
  const hasBills = home.bills.length > 0 || home.payday !== null;
  const hasAccounts = home.accounts.length > 0;
  return (
    <div className="animate-fade-in">
      <Dashboard>
        <Cell className={hasBills || hasAccounts ? '@3xl:col-span-8' : '@3xl:col-span-12'}>
          <FreeToSpend home={home} />
          <NextStepLine step={home.next_step} />
          <WaitingMessages />
          <Warnings list={home.warnings} />
        </Cell>
        {(hasBills || hasAccounts) && <Cell className="@3xl:col-span-4">{hasBills ? <Bills home={home} /> : <AccountLines home={home} />}</Cell>}
      </Dashboard>
      {hasAccounts && <Trends aside={hasBills && <AccountLines home={home} />} />}
      <WealthLines home={home} />
    </div>
  );
}

function Cell({ className, children }: { className: string; children: ReactNode }) {
  return <div className={cn('min-w-0 bg-canvas', className)}>{children}</div>;
}

/** One period for every chart below it. */
function Trends({ aside }: { aside: ReactNode }) {
  const [params, setParams] = useSearchParams();
  const asked = params.get('period');
  const period = isPeriod(asked) ? asked : '4w';
  const { data, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['ledger', 'analytics', period],
    queryFn: async ({ signal }) => ({ period, ...(await homeApi.analytics(period, signal)) }),
    placeholderData: keepPreviousData,
  });
  const panel = { data, error: data ? undefined : error?.message, onRetry: () => void refetch() };
  return (
    <section aria-label="Analytics">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-2.5 sm:px-6">
        <h2 className="font-semibold">Analytics</h2>
        <Segmented label="Period" options={periods} value={period} onChange={(next) => setParams(next === '4w' ? {} : { period: next }, { replace: true })} />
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
