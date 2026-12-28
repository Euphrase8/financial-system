import { ArrowRight, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StatusText } from '@/components/shared/StatusText';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/Progress';
import { useMessages } from '@/features/capture/queries';
import { BuyLink } from '@/features/forecast/BuyLink';
import { useMe } from '@/features/identity/queries';
import { useEntries } from '@/features/ledger/entry-context';
import { settleDraft, statusOf } from '@/features/planning/plan';
import { cn } from '@/lib/cn';
import { formatDay } from '@/lib/dates';
import { moneyText } from '@/lib/money';
import type { Home, NextStep, Warning } from './api';
import { noticeOf, paydayText, steps } from './home';

/** The leading figure, then the two that explain it. */
export function FreeToSpend({ home }: { home: Home }) {
  const { currency } = useMe();
  const { free_to_spend, total, set_aside, daily_limit, spent_today, left_today, today } = home;
  const over = left_today !== null && left_today < 0;
  return (
    <section aria-label="Free to spend" className="px-4 pt-6 pb-6 sm:px-6 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <p className="text-[13px] text-muted">Free to spend</p>
          <p className="mt-2 text-[36px] leading-none font-semibold tracking-tight tabular-nums">
            <span className="mr-2 text-base font-medium text-muted">{currency}</span>
            {moneyText(free_to_spend)}
          </p>
        </div>
        <BuyLink />
      </div>
      <dl className="mt-6 grid grid-cols-2 border-t border-line pt-4">
        <Figure to="/accounts" name="All money" detail={set_aside > 0 ? `${moneyText(set_aside)} set aside` : undefined}>
          {moneyText(total)}
        </Figure>
        <Figure
          to={daily_limit > 0 ? `/activity?type=expense&from=${today}&to=${today}` : '/plan'}
          name={over ? 'Over today' : 'Left today'}
          detail={daily_limit > 0 ? `of ${moneyText(daily_limit)}` : undefined}
          className="border-l border-line pl-4"
        >
          {left_today === null ? 'No limit set' : <span className={cn(over && 'text-danger')}>{moneyText(Math.abs(left_today))}</span>}
        </Figure>
      </dl>
      {daily_limit > 0 && <Progress label="Spent of today's limit" value={Math.min(1, spent_today / daily_limit)} className={cn('mt-4', over && '[&>div]:bg-danger')} />}
    </section>
  );
}

function Figure({ to, name, detail, className, children }: { to: string; name: string; detail?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-[13px] text-muted">{name}</dt>
      <dd className="mt-1">
        <Link to={to} className="text-lg font-semibold tabular-nums transition-colors hover:text-accent">
          {children}
        </Link>
        {detail && <span className="block truncate text-[13px] text-muted tabular-nums">{detail}</span>}
      </dd>
    </div>
  );
}

/** One thing to do next, for a person who just started. */
export function NextStepLine({ step }: { step: NextStep | null }) {
  const navigate = useNavigate();
  const { add } = useEntries();
  if (!step) return null;
  const { title, action, to } = steps[step];
  return (
    <section aria-label="Next step" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-4 sm:px-6">
      <p className="font-medium">{title}</p>
      <Button variant="primary" icon={ArrowRight} onClick={() => (to ? void navigate(to) : add())}>
        {action}
      </Button>
    </section>
  );
}

/** Pasted messages that still need an answer. */
export function WaitingMessages() {
  const waiting = useMessages().data?.length ?? 0;
  if (waiting === 0) return null;
  return (
    <Link to="/capture" className="group flex min-h-12 items-center gap-3 border-t border-line px-4 py-2.5 transition-colors hover:bg-sunken focus-visible:-outline-offset-2 sm:px-6">
      <span className="flex-1 font-medium">{waiting === 1 ? '1 message to check' : `${waiting} messages to check`}</span>
      <ChevronRight aria-hidden size={16} strokeWidth={1.75} className="text-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

export function Warnings({ list }: { list: Warning[] }) {
  if (list.length === 0) return null;
  return (
    <section aria-label="Needs you">
      <ul className="divide-y divide-line border-t border-line">
        {list.map((warning) => {
          const { text, detail, tone, to } = noticeOf(warning);
          return (
            <li key={`${warning.kind}-${warning.id}-${warning.on}`}>
              <Link to={to} className="group flex min-h-12 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-sunken focus-visible:-outline-offset-2 sm:px-6">
                <StatusText status={warning.kind} label={text} tone={tone} className="min-w-0 flex-1 truncate" />
                <span className="shrink-0 text-[13px] text-muted tabular-nums">{detail}</span>
                <ChevronRight aria-hidden size={16} strokeWidth={1.75} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** What must still be paid before money comes in again. */
export function Bills({ home }: { home: Home }) {
  const { add } = useEntries();
  const { bills } = home;
  if (bills.length === 0 && !home.payday) return null;
  const due = bills.reduce((sum, { month }) => sum + month.expected, 0);
  return (
    <section aria-label="Bills" className="border-t border-line pt-5 pb-6">
      <div className="flex items-baseline justify-between gap-4 px-4 pb-3 sm:px-6">
        <h2 className="font-semibold">{paydayText(home)}</h2>
        <Link to="/plan" className="text-[13px] text-muted tabular-nums transition-colors hover:text-accent">
          {bills.length > 0 ? `${moneyText(due)} to pay` : 'Nothing to pay'}
        </Link>
      </div>
      {bills.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {bills.map((item) => {
            const { label, tone } = statusOf(item);
            return (
              <li key={`${item.id}-${item.month.period}`} className="flex min-h-14 items-center gap-3 px-4 py-2 sm:px-6">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{item.title}</p>
                  <p className="text-[13px] text-muted">
                    {formatDay(item.month.due_on, 'en-GB', { day: 'numeric', month: 'short' })}
                    {item.month.status !== 'upcoming' && <StatusText status={item.month.status} label={label} tone={tone} className="ml-1.5" />}
                  </p>
                </div>
                <span className="font-semibold tabular-nums">{moneyText(item.month.expected)}</span>
                <Button className="h-10 px-3 sm:h-9" aria-label={`Pay ${item.title}`} onClick={() => add(settleDraft(item))}>
                  Pay
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
