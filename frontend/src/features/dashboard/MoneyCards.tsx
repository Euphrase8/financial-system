import { Eye, EyeOff, PiggyBank, Wallet, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { beside } from '@/components/shared/use-opened';
import { Guilloche } from '@/components/motion/Guilloche';
import { useMe } from '@/features/identity/queries';
import { accountIcon } from '@/features/ledger/kinds';
import { cn } from '@/lib/cn';
import { moneyText } from '@/lib/money';
import { setAmountsHidden, useAmountsHidden } from '@/lib/privacy';
import type { Home } from './api';
import { paydayText } from './home';

/** Cells split by thin lines. A last one that stands alone takes the whole row. */
const cells = 'grid grid-cols-2 gap-px bg-line [&>*:last-child:nth-child(odd)]:col-span-2';

/** What is free to spend, and how much of today's limit is left of it. */
export function LeadCard({ home }: { home: Home }) {
  const { currency } = useMe();
  const hidden = useAmountsHidden();
  const Glyph = hidden ? EyeOff : Eye;
  return (
    <section aria-label="Free to spend" className="relative isolate mx-3 mb-3 overflow-hidden rounded-xl bg-money p-4 text-white">
      {/* The line work of a banknote, still, because figures are read on it. */}
      <Guilloche className="absolute -top-24 -right-24 -z-10 size-72 [&_g]:animate-none [&_g]:stroke-white/14 [&_g>path:last-child]:stroke-white/14" />
      <div className="flex items-start justify-between">
        <p className="text-[13px] text-white/85">Free to spend</p>
        <button
          type="button"
          aria-label={hidden ? 'Show amounts' : 'Hide amounts'}
          aria-pressed={hidden}
          onClick={() => setAmountsHidden(!hidden)}
          className="-mt-3 -mr-3 grid size-11 place-items-center rounded-xl outline-white transition-[scale] duration-150 ease-out active:scale-90"
        >
          <Glyph aria-hidden size={20} strokeWidth={1.75} />
        </button>
      </div>
      <p className="-mt-1 truncate text-[32px] leading-10 font-semibold tracking-tight tabular-nums">
        <span className="mr-1.5 text-sm font-medium tracking-normal text-white/85">{currency}</span>
        {moneyText(home.free_to_spend)}
      </p>
      <p className="text-[13px] text-white/85">{paydayText(home)}</p>
      <Today home={home} />
    </section>
  );
}

function Today({ home: { daily_limit, spent_today, left_today, today } }: { home: Home }) {
  const line = 'mt-3 -mx-4 -mb-4 block border-t border-white/20 px-4 pt-2.5 pb-3 text-[13px] outline-white focus-visible:-outline-offset-2 active:bg-white/10';
  if (left_today === null) {
    return (
      <Link to="/settings?view=money" className={line}>
        Set a daily limit
      </Link>
    );
  }
  const over = left_today < 0;
  return (
    <Link to={`/activity?type=expense&from=${today}&to=${today}`} className={line}>
      <span className="flex items-end justify-between gap-3 tabular-nums">
        <span className="min-w-0">
          <span className="block text-white/85">{over ? 'Over today' : 'Left today'}</span>{' '}
          {/* Amber warns, mint is fine. Both read well on the green. */}
          <strong className={cn('block truncate text-xl leading-7 font-semibold tracking-tight', over ? 'text-[#ffd27a]' : 'text-[#a8f5c8]')}>{moneyText(Math.abs(left_today))}</strong>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-white/85">Spent</span>{' '}
          <span className="block leading-7">
            <span className="text-[15px] font-semibold">{moneyText(spent_today)}</span> <span className="text-white/85">of {moneyText(daily_limit)}</span>
          </span>
        </span>
      </span>
    </Link>
  );
}

/** All money and what is set aside, then the accounts, two in a row. */
export function Balances({ home }: { home: Home }) {
  return (
    <div className={cells}>
      <Tile to="/accounts" icon={Wallet} name="All money" amount={home.total} />
      <Tile to="/wealth?view=akiba" icon={PiggyBank} name="Akiba" amount={home.set_aside} />
    </div>
  );
}

const shownAccounts = 4;

export function AccountTiles({ home: { accounts } }: { home: Home }) {
  return (
    <section aria-label="Accounts">
      <div className="flex min-h-12 items-center justify-between px-4">
        <h2 className="text-[15px] font-semibold">Accounts</h2>
        <Link to="/accounts" className="-mr-2 flex min-h-11 items-center px-2 text-[13px] font-medium text-accent">
          {accounts.length > shownAccounts ? `See all ${accounts.length}` : 'See all'}
        </Link>
      </div>
      <div className={cn(cells, 'border-t border-line')}>
        {accounts.slice(0, shownAccounts).map(({ id, name, kind, balance }) => (
          <Tile key={id} to={`/accounts/${id}`} icon={accountIcon[kind]} name={name} amount={balance} />
        ))}
      </div>
    </section>
  );
}

function Tile({ to, icon: Icon, name, amount }: { to: string; icon: LucideIcon; name: ReactNode; amount: number }) {
  return (
    <Link to={to} {...beside} className="block min-w-0 bg-canvas px-4 py-3 transition-colors duration-150 focus-visible:-outline-offset-2 active:bg-sunken">
      <span className="flex items-center gap-2 text-[13px] text-muted">
        <Icon aria-hidden size={16} strokeWidth={1.75} className="shrink-0 text-accent" />
        <span className="truncate">{name}</span>
      </span>{' '}
      <span className={cn('mt-1 block truncate text-lg leading-6 font-semibold tracking-tight tabular-nums', amount < 0 && 'text-danger')}>{moneyText(amount)}</span>
    </Link>
  );
}
