import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BarList } from '@/components/charts/BarList';
import { ColumnChart } from '@/components/charts/ColumnChart';
import { Panel } from '@/components/charts/Dashboard';
import { Delta } from '@/components/charts/Delta';
import { TrendChart } from '@/components/charts/TrendChart';
import { cn } from '@/lib/cn';
import { moneyAxis, moneyText } from '@/lib/money';
import { dayLabel, entriesIn, percent, spanLabel, spendingRows } from './analytics';
import type { Analytics, Period } from './api';

const chartHeight = 260;
/** Charts count whole shillings, so the axis gets round numbers. */
const units = (values: number[]) => values.map((value) => value / 100);
const money = (value: number) => moneyText(Math.round(value * 100));

interface PanelProps {
  data?: Analytics;
  error?: string;
  onRetry: () => void;
  className?: string;
}

export function BalancePanel({ data, ...state }: PanelProps) {
  const labels = data?.balances.map(({ on }) => dayLabel(on)) ?? [];
  const series = [{ name: 'All money', color: 'var(--chart-1)', values: units(data?.balances.map(({ balance }) => balance) ?? []) }];
  const chart = { labels, series, format: money };
  return (
    <Panel title="All money" span={8} height={chartHeight} loading={!data} table={data && { heading: 'Day', ...chart }} {...state}>
      <TrendChart label="All money by day" {...chart} formatAxis={moneyAxis} height={chartHeight} />
    </Panel>
  );
}

export function SpendingPanel({ data, ...state }: PanelProps) {
  const rows = data ? spendingRows(data) : [];
  return (
    <Panel title="Where it went" span={4} height={chartHeight} loading={!data} {...state}>
      {rows.length > 0 ? <BarList rows={rows} format={moneyText} /> : <p className="text-muted">Nothing spent</p>}
    </Panel>
  );
}

export function FlowPanel({ data, period, span, className, ...state }: PanelProps & { period: Period; span: 8 | 12 }) {
  const spans = data?.spans ?? [];
  const series = [
    { name: 'In', color: 'var(--chart-2)', values: units(spans.map(({ income }) => income)) },
    { name: 'Out', color: 'var(--chart-1)', values: units(spans.map(({ spent }) => spent)) },
  ];
  const chart = { labels: spans.map(({ from }) => spanLabel(period, from)), series, format: money };
  return (
    <Panel
      title="In and out"
      span={span}
      // Without the accounts beside it, it fills the row.
      className={cn('max-lg:col-span-full!', className)}
      height={chartHeight + 76}
      loading={!data}
      legend={series}
      table={data && { heading: period === '12m' ? 'Month' : 'Week from', ...chart }}
      {...state}
    >
      {data && <Totals data={data} />}
      <ColumnChart label={period === '12m' ? 'In and out by month' : 'In and out by week'} {...chart} formatAxis={moneyAxis} height={chartHeight} />
    </Panel>
  );
}

function Totals({ data }: { data: Analytics }) {
  const { income, spent, before } = data;
  const kept = income - spent;
  return (
    <dl className="mb-4 grid min-h-15 grid-cols-3 gap-4">
      <Total name="In" to={entriesIn(data, { type: 'income' })} value={income}>
        {before && <Delta value={income} previous={before.income} format={percent} />}
      </Total>
      <Total name="Out" to={entriesIn(data, { type: 'expense' })} value={spent}>
        {before && <Delta value={spent} previous={before.spent} format={percent} downIsGood />}
      </Total>
      <Total name={kept < 0 ? 'Over income' : 'Kept'} value={Math.abs(kept)}>
        {income > 0 && kept >= 0 && <span className="text-[13px] text-muted tabular-nums">{Math.round((kept / income) * 100)}% of income</span>}
      </Total>
    </dl>
  );
}

function Total({ name, value, to, children }: { name: string; value: number; to?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-muted">{name}</dt>
      <dd className="mt-0.5">
        <span className="block truncate text-base font-semibold tabular-nums sm:text-lg">
          {to ? (
            <Link to={to} className="transition-colors hover:text-accent">
              {moneyText(value)}
            </Link>
          ) : (
            moneyText(value)
          )}
        </span>
        {children}
      </dd>
    </div>
  );
}
