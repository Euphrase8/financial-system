import { Archive, ArchiveRestore, Ellipsis, FileSpreadsheet, Pencil } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/States';
import { SystemPage } from '@/components/system/SystemPage';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { toast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/api';
import { useMe } from '@/features/identity/queries';
import { cn } from '@/lib/cn';
import { moneyText } from '@/lib/money';
import { AccountForm } from './AccountForm';
import { ledgerApi, type Account } from './api';
import { CheckPanel } from './CheckPanel';
import { CheckState } from './CheckState';
import { EntryList } from './EntryList';
import { accountKind } from './kinds';
import { useAccounts, useLedgerWrite, useTransactions } from './queries';

interface AccountPageProps {
  /** What of the balance is free, from the module that sets money aside. */
  split?: (account: Account) => ReactNode;
}

export function AccountPage({ split }: AccountPageProps) {
  const { id } = useParams();
  const accounts = useAccounts();
  const account = accounts.data?.find((one) => one.id === id);
  if (accounts.isPending) return <LoadingState label="Loading account" rows={8} />;
  if (!accounts.data) return <ErrorState message={accounts.error?.message ?? ''} onRetry={() => void accounts.refetch()} />;
  if (!account) return <SystemPage kind="not-found" />;
  return <Statement key={account.id} account={account} split={split?.(account)} />;
}

function Statement({ account, split }: { account: Account; split: ReactNode }) {
  const me = useMe();
  const [checking, setChecking] = useState(false);
  const list = useTransactions({ account_id: account.id });
  const pages = list.data?.pages ?? [];
  return (
    <>
      <header className="border-b border-line px-4 pt-3 pb-6 sm:px-6">
        <Breadcrumb trail={[{ label: 'Accounts', to: '/accounts' }]} />
        <div className="mt-1 flex items-center justify-between gap-3">
          <h1 className="min-w-0 truncate text-lg font-semibold">{account.name}</h1>
          <AccountMenu account={account} />
        </div>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
          <div>
            <p className={cn('text-[36px] leading-none font-semibold tracking-tight tabular-nums', account.balance < 0 && 'text-danger')}>
              <span className="mr-2 text-base font-medium text-muted">{me.currency}</span>
              {moneyText(account.balance)}
            </p>
            <p className="mt-3 flex flex-wrap gap-x-4 text-[13px] text-muted">
              <span>{account.archived_at ? 'Archived' : accountKind[account.kind]}</span>
              <span>
                <CheckState account={account} />
              </span>
            </p>
            {account.balance < 0 && <p className="mt-1 text-[13px] text-danger">Below zero. An entry may be missing or wrong.</p>}
          </div>
          {!account.archived_at && (
            <Button onClick={() => setChecking(true)} className="max-sm:w-full">
              Check balance
            </Button>
          )}
        </div>
      </header>
      {split}
      {list.isPending && <LoadingState label="Loading entries" rows={6} />}
      {list.isError && pages.length === 0 && <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />}
      {pages[0]?.total === 0 && <EmptyState art="activity" title="No entries in this account" />}
      {(pages[0]?.total ?? 0) > 0 && (
        <EntryList
          pages={pages}
          statement
          more={list.hasNextPage ? { load: () => void list.fetchNextPage(), loading: list.isFetchingNextPage } : undefined}
        />
      )}
      <CheckPanel account={account} open={checking} onOpenChange={setChecking} />
    </>
  );
}

function AccountMenu({ account }: { account: Account }) {
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState(false);
  const archived = account.archived_at !== null;
  const archive = useLedgerWrite(() => ledgerApi.changeAccount(account.id, { archived: !archived }));
  const toggle = () =>
    archive.mutate(undefined, {
      onSuccess: () => void toast.success(archived ? 'Account restored' : 'Account archived'),
      onError: (error) => void toast.error(messageFor(error)),
    });
  return (
    <>
      <Menu trigger={<IconButton icon={Ellipsis} label="More actions" loading={archive.isPending} />}>
        {!archived && (
          <MenuItem icon={FileSpreadsheet} onSelect={() => void navigate(`/accounts/${account.id}/import`)}>
            Import statement
          </MenuItem>
        )}
        <MenuItem icon={Pencil} onSelect={() => setRenaming(true)}>
          Rename
        </MenuItem>
        <MenuItem icon={archived ? ArchiveRestore : Archive} onSelect={toggle}>
          {archived ? 'Restore' : 'Archive'}
        </MenuItem>
      </Menu>
      <AccountForm account={account} open={renaming} onOpenChange={setRenaming} />
    </>
  );
}
