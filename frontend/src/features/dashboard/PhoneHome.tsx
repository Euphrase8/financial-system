import { Bell, ScanLine } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/shared/BrandMark';
import { ThemeMenu } from '@/components/shared/ThemeMenu';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { useMessages } from '@/features/capture/queries';
import { useMe } from '@/features/identity/queries';
import { cn } from '@/lib/cn';
import { Actions, Badge } from './Actions';
import type { Home } from './api';
import { AccountTiles, Balances, LeadCard } from './MoneyCards';
import { Bills, NextStepLine, WaitingMessages, Warnings } from './now';
import { Portrait, ProfileSheet } from './ProfileSheet';
import { SpendingCards } from './SpendingCards';
import { greeting } from './spending';

const round = 'relative grid size-11 shrink-0 place-items-center rounded-full text-ink [&>svg]:size-5.5 transition-[background-color,scale] duration-150 ease-out active:scale-90 active:bg-sunken motion-reduce:active:scale-100 sm:size-11';

/** The top line of Home: who it is for, and what waits for them. */
export function PhoneTop({ home }: { home?: Home }) {
  const me = useMe();
  const [hello] = useState(() => greeting(new Date().getHours()));
  const [news, setNews] = useState(false);
  const [profile, setProfile] = useState(false);
  const messages = useMessages().data?.length ?? 0;
  const warnings = home?.warnings ?? [];
  const count = warnings.length + messages;
  return (
    <header className="sticky top-[env(safe-area-inset-top)] z-20 flex h-14 items-center bg-canvas px-3">
      <h1 className="sr-only">Home</h1>
      <BrandMark className="size-10" />
      <p className="min-w-0 flex-1 pl-2 leading-[18px]">
        <span className="block truncate text-[13px] text-muted">{hello}</span>
        <span className="block truncate text-[15px] font-semibold">{me.name.split(' ')[0]}</span>
      </p>
      <ThemeMenu className={round} />
      <Link to="/receipt" aria-label="Scan a receipt" className={cn(round, 'max-[339px]:hidden')}>
        <ScanLine aria-hidden size={22} strokeWidth={1.6} />
      </Link>
      <button type="button" aria-label="Notices" onClick={() => setNews(true)} className={round}>
        <Bell aria-hidden size={22} strokeWidth={1.6} />
        {count > 0 && <Badge count={count} className="absolute top-0.5 right-0" />}
      </button>
      <button type="button" aria-label="Profile" onClick={() => setProfile(true)} className="ml-1.5 grid size-11 shrink-0 place-items-center rounded-full transition-[scale] duration-150 ease-out active:scale-90 motion-reduce:active:scale-100">
        <Portrait />
      </button>
      <BottomSheet open={news} onOpenChange={setNews} title="Notices">
        {count === 0 ? (
          <p className="py-8 text-center text-muted">Nothing needs you now</p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-line bg-surface [&>*:first-child]:border-t-0 [&>section:first-child>ul]:border-t-0">
            <Warnings list={warnings} />
            <WaitingMessages />
          </div>
        )}
      </BottomSheet>
      <ProfileSheet open={profile} onOpenChange={setProfile} />
    </header>
  );
}

/** Cards rise one after another when the app opens, not on every visit. */
let entered = false;

export function PhoneHome({ home }: { home: Home }) {
  const [enter] = useState(!entered);
  const waiting = useMessages().data?.length ?? 0;
  useEffect(() => {
    entered = true;
  }, []);
  const steps: { key: string; content: ReactNode }[] = [
    { key: 'lead', content: <LeadCard home={home} /> },
    ...(home.next_step ? [{ key: 'next', content: <NextStepLine step={home.next_step} /> }] : []),
    { key: 'balances', content: <Balances home={home} /> },
    { key: 'actions', content: <Actions waiting={waiting} /> },
    ...(home.warnings.length > 0 ? [{ key: 'needs', content: <Warnings list={home.warnings} /> }] : []),
    ...(home.accounts.length > 0 ? [{ key: 'spending', content: <SpendingCards home={home} /> }] : []),
    ...(home.bills.length > 0 || home.payday ? [{ key: 'bills', content: <Bills home={home} /> }] : []),
    ...(home.accounts.length > 0 ? [{ key: 'accounts', content: <AccountTiles home={home} /> }] : []),
  ];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] border-b border-line pb-px">
      {steps.map(({ key, content }, index) => (
        <div
          key={key}
          // One page, split by thin lines. What is inside brings no line of its own at the top.
          className={cn(index > 0 && 'border-t border-line [&>section]:border-t-0 [&>section>ul:first-child]:border-t-0', enter && 'animate-enter')}
          style={enter ? { animationDelay: `${index * 60}ms` } : undefined}
        >
          {content}
        </div>
      ))}
    </div>
  );
}
