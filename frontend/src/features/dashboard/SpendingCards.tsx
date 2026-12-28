import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { TrendChart } from '@/components/charts/TrendChart';
import { ErrorState } from '@/components/shared/States';
import { Carousel } from '@/components/ui/Carousel';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { monthEnd } from '@/lib/dates';
import { moneyAxis, moneyText } from '@/lib/money';
import { entriesIn } from './analytics';
import { homeApi, type Home, type MonthSpending } from './api';
import { daysIn, monthName, ordinal, paceOf, runningTotal, sharesOf } from './spending';

/** Every view has this height, so nothing below moves. */
const view = 'flex h-60 flex-col';

/** Three looks at spending: how fast, on what, and month against month. */
export function SpendingCards({ home }: { home: Home }) {
  // Below the ledger, so every entry refreshes it.
  const { data, error, refetch } = useQuery({ queryKey: ['ledger', 'spending'], queryFn: ({ signal }) => homeApi.spending(signal) });
  if (!data) {
    return <div className="grid h-79 content-center p-4">{error ? <ErrorState message={error.message} onRetry={() => void refetch()} /> : <Skeleton className="h-60" />}</div>;
  }
  const day = Number(home.today.slice(8));
  return (
    <Carousel
      label="Spending"
      slides={[
        { key: 'pace', label: 'This month', content: <Pace months={data} day={day} /> },
        { key: 'shares', label: 'Categories', content: <Shares home={home} /> },
        { key: 'months', label: 'Months', content: <Months months={data} day={day} /> },
      ]}
    />
  );
}

/** The month as it adds up, with the month before behind it. */
function Pace({ months, day }: { months: MonthSpending[]; day: number }) {
  const [now, before] = months;
  if (!now) return null;
  // Without spending there is nothing to compare with.
  const other = before && before.spent > 0 ? before : undefined;
  const pace = other && paceOf(now, other, day);
  const line = (month: MonthSpending, color: string) => ({ name: monthName(month.period), color, values: runningTotal(month).map((amount) => amount / 100) });
  return (
    <div className={view}>
      <p className="text-2xl leading-7 font-semibold tracking-tight tabular-nums">{moneyText(now.spent)}</p>
      <p className="mt-0.5 mb-3 truncate text-[13px] text-muted">
        {pace && other ? (
          <>
            <span className={cn('font-medium', pace.more ? 'text-danger' : 'text-success')}>
              {moneyText(pace.amount)} {pace.more ? 'more' : 'less'}
            </span>{' '}
            than by {day} {monthName(other.period)}
          </>
        ) : (
          `Spent in ${monthName(now.period, 'long')}`
        )}
      </p>
      {/* A swipe turns the view, a tap reads a day. */}
      <div className="mt-auto [&_[role=slider]]:touch-auto">
        <TrendChart
          label={`Spending in ${monthName(now.period, 'long')} as it adds up`}
          labels={Array.from({ length: Math.max(daysIn(now.period), other?.days.length ?? 0) }, (_, index) => String(index + 1))}
          series={[line(now, 'var(--accent)'), ...(other ? [line(other, 'var(--chart-quiet)')] : [])]}
          format={(value) => moneyText(Math.round(value * 100))}
          formatAxis={moneyAxis}
          height={176}
          area={0.28}
        />
      </div>
    </div>
  );
}

const RADIUS = 48;

function Shares({ home: { month, today } }: { home: Home }) {
  const shares = sharesOf(month);
  const range = { from: `${month.period}-01`, to: today };
  if (shares.length === 0) return <p className={cn(view, 'items-center justify-center text-muted')}>Nothing spent this month</p>;
  return (
    <div className={cn(view, 'flex-row items-center gap-4')}>
      <div className="relative size-30 shrink-0">
        <svg aria-hidden viewBox="0 0 120 120" fill="none" className="size-full -rotate-90">
          {shares.map(({ name, part, color }, index) => {
            const from = shares.slice(0, index).reduce((sum, one) => sum + one.part * 100, 0);
            // A little less than its part, which leaves a gap before the next one.
            const length = Math.max(0.5, part * 100 - (shares.length > 1 ? 1 : 0));
            return <circle key={name} cx={60} cy={60} r={RADIUS} stroke={color} strokeWidth={14} pathLength={100} strokeDasharray={`${length} 200`} strokeDashoffset={-from} />;
          })}
        </svg>
        <p className="absolute inset-0 grid place-content-center text-center">
          <span className="text-lg leading-5 font-semibold tabular-nums">{Math.round((shares[0]?.part ?? 0) * 100)}%</span>
          <span className="max-w-20 truncate text-xs text-muted">{shares[0]?.name}</span>
        </p>
      </div>
      <ul className="min-w-0 flex-1 divide-y divide-line">
        {shares.map(({ id, name, amount, color }) => (
          <li key={name}>
            <Link to={entriesIn(range, id ? { category_id: id } : { type: 'expense' })} className="flex min-h-11 items-center gap-2 text-[13px]">
              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: color }} />
              <span className="min-w-0 flex-1 truncate">{name}</span> <span className="font-semibold tabular-nums">{moneyText(amount)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Up to six months as columns. Pressing one shows its amount. */
function Months({ months, day }: { months: MonthSpending[]; day: number }) {
  const [period, setPeriod] = useState(months[0]?.period);
  const month = months.find((one) => one.period === period) ?? months[0];
  if (!month) return null;
  const top = Math.max(1, ...months.map(({ spent }) => spent));
  return (
    <div className={view}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-2xl leading-7 font-semibold tracking-tight tabular-nums">{moneyText(month.spent)}</p>
          <p className="mt-0.5 text-[13px] text-muted">{month === months[0] ? `${monthName(month.period, 'long')}, by the ${ordinal(day)}` : monthName(month.period, 'long')}</p>
        </div>
        <Link
          to={entriesIn({ from: `${month.period}-01`, to: monthEnd(`${month.period}-01`) }, { type: 'expense' })}
          className="-mt-2 -mr-2 flex min-h-11 items-center px-2 text-[13px] font-medium text-accent"
        >
          Entries
        </Link>
      </div>
      <div className="mt-3 flex min-h-0 flex-1 items-stretch gap-2">
        {months.toReversed().map((one) => (
          <button
            key={one.period}
            type="button"
            aria-pressed={one === month}
            aria-label={`${monthName(one.period, 'long')}, ${moneyText(one.spent)} spent`}
            onClick={() => setPeriod(one.period)}
            className="flex max-w-16 min-w-0 flex-1 flex-col items-center gap-1.5 rounded-md"
          >
            <span className="flex w-full flex-1 items-end border-b border-line">
              <span
                className={cn('w-full origin-bottom animate-grow rounded-t-sm transition-colors duration-150', one === month ? 'bg-accent' : 'bg-[var(--chart-quiet)] opacity-60')}
                style={{ height: `${Math.max(one.spent > 0 ? 2 : 0, (one.spent / top) * 100)}%` }}
              />
            </span>
            <span className={cn('text-xs', one === month ? 'font-semibold' : 'text-muted')}>{monthName(one.period)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
