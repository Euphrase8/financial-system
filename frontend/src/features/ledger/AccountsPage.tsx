import { ChevronRight, Plus, Settings } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/States';
import { ShareBar } from '@/components/charts/ShareBar';
import { Button } from '@/components/ui/Button';
import { useMe } from '@/features/identity/queries';
import { cn } from '@/lib/cn';
import { moneyText } from '@/lib/money';
import { AccountForm } from './AccountForm';
import type { Account, AccountKind } from './api';
import { CheckState } from './CheckState';
import { accountIcon, accountKind } from './kinds';
import { useAccounts } from './queries';

const kinds: { kind: AccountKind; color: string }[] = [
  { kind: 'mobile', color: 'var(--chart-2)' },
  { kind: 'bank', color: 'var(--chart-1)' },
  { kind: 'cash', color: 'var(--chart-3)' },
];

export function AccountsPage() {
  const me = useMe();
  const { data, error, refetch } = useAccounts();
  const [adding, setAdding] = useState(false);
  const open = data?.filter(({ archived_at }) => !archived_at) ?? [];
  const archived = data?.filter(({ archived_at }) => archived_at) ?? [];
  const total = open.reduce((sum, { balance }) => sum + balance, 0);
  const parts = kinds
    .map(({ kind, color }) => ({ label: accountKind[kind], color, value: open.reduce((sum, account) => sum + (account.kind === kind ? account.balance : 0), 0) }))
    .filter(({ value }) => value !== 0);
  const canSplit = parts.length > 1 && parts.every(({ value }) => value > 0);

  return (
    <>
      <PageHeader
        title="Accounts"
        actions={
          <>
            <Link to="/settings" aria-label="Settings" className="grid size-11 place-items-center rounded-md text-muted transition-colors hover:text-ink lg:hidden">
              <Settings aria-hidden size={20} strokeWidth={1.75} />
            </Link>
            <Button icon={Plus} iconMotion="turn" onClick={() => setAdding(true)}>
              New account
            </Button>
          </>
        }
      />
      {!data && !error && <LoadingState label="Loading accounts" rows={6} />}
      {!data && error && <ErrorState message={error.message} onRetry={() => void refetch()} />}
      {data && open.length === 0 && <EmptyState art="directory" title="No accounts yet" />}
      {open.length > 0 && (
        <section aria-label="Total" className={cn('grid gap-6 px-4 py-8 sm:px-6', canSplit && 'lg:grid-cols-2 lg:items-center lg:gap-12')}>
          <div>
            <p className="text-[13px] text-muted">Money in all accounts</p>
            <p className={cn('mt-2 text-[36px] leading-none font-semibold tracking-tight tabular-nums', total < 0 && 'text-danger')}>
              <span className="mr-2 text-base font-medium text-muted">{me.currency}</span>
              {moneyText(total)}
            </p>
          </div>
          {canSplit && <ShareBar parts={parts} format={(value) => moneyText(value)} formatShare={(share) => `${Math.round(share * 100)}%`} />}
        </section>
      )}
      <AccountRows accounts={open} />
      {archived.length > 0 && (
        <section aria-label="Archived">
          <h2 className="px-4 pt-8 pb-3 text-[13px] font-medium text-muted sm:px-6">Archived</h2>
          <AccountRows accounts={archived} />
        </section>
      )}
      <AccountForm open={adding} onOpenChange={setAdding} />
    </>
  );
}

function AccountRows({ accounts }: { accounts: Account[] }) {
  if (accounts.length === 0) return null;
  return (
    <ul className="divide-y divide-line border-y border-line">
      {accounts.map((account) => {
        const Icon = accountIcon[account.kind];
        return (
          <li key={account.id}>
            <Link
              to={`/accounts/${account.id}`}
              className="group flex min-h-[72px] items-center gap-3 px-4 py-3 transition-colors hover:bg-sunken focus-visible:-outline-offset-2 sm:gap-4 sm:px-6"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sunken text-muted">
                <Icon aria-hidden size={20} strokeWidth={1.75} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{account.name}</span>
                <span className="block truncate text-[13px] text-muted">
                  <CheckState account={account} />
                </span>
              </span>
              <span className="text-right">
                <span className={cn('block text-base font-semibold tabular-nums', account.balance < 0 && 'text-danger')}>{moneyText(account.balance)}</span>
                {account.balance < 0 ? (
                  <span className="block text-[13px] text-danger">Below zero</span>
                ) : (
                  account.set_aside > 0 && <span className="block text-[13px] text-muted tabular-nums">{moneyText(account.free)} free</span>
                )}
              </span>
              <ChevronRight aria-hidden size={16} strokeWidth={1.75} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
