import { useQuery } from '@tanstack/react-query';
import { Eye, EyeOff, FileText, Settings, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState, LoadingState } from '@/components/shared/States';
import { IconButton } from '@/components/ui/IconButton';
import { setAmountsHidden, useAmountsHidden } from '@/lib/privacy';
import { homeApi, type Home } from './api';
import { Bills, FreeToSpend, NextStepLine, WaitingMessages, Warnings } from './now';
import { AccountLines, ThisMonth, WealthLines } from './overview';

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
  return (
    <div className="animate-fade-in lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:divide-x lg:divide-line">
      <div className="min-w-0">
        <FreeToSpend home={home} />
        <NextStepLine step={home.next_step} />
        <WaitingMessages />
        <Warnings list={home.warnings} />
        <Bills home={home} />
      </div>
      <div className="min-w-0 max-lg:border-t max-lg:border-line">
        <AccountLines home={home} />
        <ThisMonth home={home} />
        <WealthLines home={home} />
      </div>
    </div>
  );
}
