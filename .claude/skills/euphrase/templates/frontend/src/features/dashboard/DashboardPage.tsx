import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronRight, RefreshCw } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { BarList } from '@/components/charts/BarList';
import { ColumnChart } from '@/components/charts/ColumnChart';
import { Dashboard, Panel } from '@/components/charts/Dashboard';
import { Delta } from '@/components/charts/Delta';
import type { ChartSeries } from '@/components/charts/Plot';
import { ShareBar } from '@/components/charts/ShareBar';
import { Sparkline } from '@/components/charts/Sparkline';
import { TrendChart } from '@/components/charts/TrendChart';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/States';
import { IconButton } from '@/components/ui/IconButton';
import { cn } from '@/lib/cn';
import type { Formatters } from '@/lib/format';
import { loadDashboard, ranges, type Figure, type LoadDashboard, type Range } from './api';

interface DashboardPageProps {
  format: Formatters;
  load?: LoadDashboard;
}

const isRange = (value: string | null): value is Range => value !== null && Object.hasOwn(ranges, value);
const HEADINGS: Record<Range, string> = { '7d': 'Day', '30d': 'Day', '90d': 'Week of', '12m': 'Month' };
/** Good, waiting, late. Status text colors are too alike to fill shapes with. */
const MIX = ['var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-1)'];
/** Holds the shape of the last row while the first answer loads. */
const NO_RANKINGS = ['Ranking', 'Comparison'].map((title) => ({ title, rows: [] }));

/** Home. One figure leads, supporting figures sit beside it, then the reasons and what to do. */
export function DashboardPage({ format, load = loadDashboard }: DashboardPageProps) {
  const [params, setParams] = useSearchParams();
  const asked = params.get('range');
  const range = isRange(asked) ? asked : '30d';
  const { data, error, isFetching, isPlaceholderData, refetch } = useQuery({
    queryKey: ['dashboard', range],
    queryFn: ({ signal }) => load(range, signal),
    placeholderData: keepPreviousData,
  });

  const show = (figure: Figure) => (figure.unit === 'money' ? format.compactMoney : format.number)(figure.value);
  const state = {
    loading: !data,
    error: error && !data ? 'This could not be loaded.' : undefined,
    onRetry: () => void refetch(),
  };
  const trend: ChartSeries[] = data
    ? [
        { name: 'This period', color: 'var(--chart-1)', values: data.lead.trend },
        { name: 'Period before', color: 'var(--chart-quiet)', values: data.lead.before },
      ]
    : [];
  const flow: ChartSeries[] =
    data?.flow.series.map((one, index) => ({ ...one, color: `var(--chart-${index + 1})` })) ?? [];
  const table = (series: ChartSeries[]) =>
    data && { heading: HEADINGS[range], labels: data.labels, series, format: format.money };

  return (
    <>
      <PageHeader
        title="Home"
        actions={
          <>
            <div role="group" aria-label="Period" className="flex gap-4 text-[13px] sm:gap-5">
              {Object.entries(ranges).map(([key, name]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={key === range}
                  onClick={() => setParams({ range: key }, { replace: true, preventScrollReset: true })}
                  className={cn(
                    'h-11 border-b-2 border-transparent whitespace-nowrap text-muted transition-colors hover:text-ink sm:h-8',
                    key === range && 'border-accent font-medium text-ink',
                  )}
                >
                  {name}
                </button>
              ))}
            </div>
            <IconButton
              icon={RefreshCw}
              label="Refresh"
              motion="turn"
              loading={isFetching}
              onClick={() => void refetch()}
              className="-mr-2"
            />
          </>
        }
      />
      <Dashboard refreshing={isPlaceholderData}>
        <Panel title={data?.lead.label ?? 'Overview'} span={8} height={300} legend={trend} table={table(trend)} {...state}>
          {data && (
            <>
              <p className="mb-5 flex h-10 items-baseline gap-x-3">
                <span className="text-4xl font-semibold tracking-tight">{show(data.lead)}</span>
                <Delta value={data.lead.value} previous={data.lead.previous} format={format.change} />
              </p>
              <TrendChart
                label={data.lead.label}
                labels={data.labels}
                series={trend}
                format={format.compactMoney}
                formatAxis={format.compact}
              />
            </>
          )}
        </Panel>
        <Panel title="Against the period before" span={4} height={300} {...state}>
          {data && (
            <dl className="grid h-[300px] grid-rows-3 divide-y divide-line">
              {data.figures.slice(0, 3).map((figure) => (
                <div key={figure.label} className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <dt className="truncate text-[13px] text-muted">{figure.label}</dt>
                    <dd className="mt-1 flex flex-wrap items-baseline gap-x-2">
                      <span className="text-xl font-semibold tracking-tight">{show(figure)}</span>
                      <Delta
                        value={figure.value}
                        previous={figure.previous}
                        format={format.change}
                        downIsGood={figure.downIsGood}
                      />
                    </dd>
                  </div>
                  <Sparkline key={data.labels[0]} values={figure.trend} />
                </div>
              ))}
            </dl>
          )}
        </Panel>

        <Panel title={data?.flow.title ?? 'Activity'} span={8} height={220} legend={flow} table={table(flow)} {...state}>
          {data && (
            <ColumnChart
              label={data.flow.title}
              labels={data.labels}
              series={flow}
              height={220}
              format={format.compactMoney}
              formatAxis={format.compact}
            />
          )}
        </Panel>
        <Panel title={data?.mix.title ?? 'Status'} span={4} height={220} {...state}>
          {data && (
            <div className="h-[220px]">
              <ShareBar
                key={data.labels[0]}
                parts={data.mix.parts.map((part, index) => ({ ...part, color: MIX[index] ?? 'var(--chart-quiet)' }))}
                format={format.compactMoney}
                formatShare={format.percent}
              />
            </div>
          )}
        </Panel>

        {(data?.rankings.slice(0, 2) ?? NO_RANKINGS).map(({ title, rows }) => (
          <Panel key={title} title={title} span={4} height={220} {...state}>
            {rows.length ? (
              <BarList key={data?.labels[0]} rows={rows} format={format.compactMoney} />
            ) : (
              <EmptyState title="Nothing in this period" />
            )}
          </Panel>
        ))}
        <Panel title="Needs attention" span={4} height={220} {...state}>
          {data?.attention.length ? (
            <ul>
              {data.attention.map(({ label, count, to }) => (
                <li key={label} className="h-11 border-b border-line">
                  <Link to={to} className="group flex h-full items-center gap-3 transition-colors hover:text-accent">
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    <span className="font-medium tabular-nums">{format.number(count)}</span>
                    <ChevronRight
                      aria-hidden
                      size={16}
                      strokeWidth={1.75}
                      className="text-muted transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Nothing is waiting" />
          )}
        </Panel>
      </Dashboard>
    </>
  );
}
