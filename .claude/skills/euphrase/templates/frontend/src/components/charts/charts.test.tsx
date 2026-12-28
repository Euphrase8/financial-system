import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import type { DashboardData } from '@/features/dashboard/api';
import { createFormatters } from '@/lib/format';
import { Delta } from './Delta';
import { barPath, linePath, ticksFor } from './scale';
import { TrendChart } from './TrendChart';

const format = createFormatters({ locale: 'en-GB', currency: 'TZS', timeZone: 'Africa/Dar_es_Salaam' });

describe('scale', () => {
  it.each([
    [[0], [0, 0.25]],
    [[3, 92], [0, 25]],
    [[1_840_000], [0, 500_000]],
  ])('gives clean ticks for %j', (values, first) => {
    const ticks = ticksFor(values);
    expect(ticks.slice(0, 2)).toEqual(first);
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(Math.max(...values));
    expect(ticks.length).toBeLessThanOrEqual(6);
  });

  it('covers losses and keeps zero', () => {
    const ticks = ticksFor([-40, 90]);
    expect(ticks[0]).toBeLessThanOrEqual(-40);
    expect(ticks.some((tick) => Math.abs(tick) === 0)).toBe(true);
  });

  it('never draws a line or bar with broken numbers', () => {
    const turning: [number, number][] = [[0, 5], [10, 5], [20, 0]];
    for (const path of [linePath([]), linePath([[1, 2]]), linePath(turning), barPath(0, 10, 50, 50)]) {
      expect(path).not.toMatch(/NaN|Infinity|undefined/);
    }
  });
});

describe('Delta', () => {
  it('always shows the direction and treats falling costs as good', () => {
    render(<Delta value={80} previous={100} format={format.change} downIsGood />);
    expect(screen.getByText('-20%')).toHaveClass('text-success');
  });

  it('does not invent a change without earlier data', () => {
    render(<Delta value={80} previous={0} format={format.change} />);
    expect(screen.getByText('No earlier data')).toBeInTheDocument();
  });
});

it('reads every point with the keyboard', async () => {
  render(
    <TrendChart
      label="Revenue"
      labels={['Mon', 'Tue', 'Wed']}
      series={[{ name: 'Revenue', color: 'red', values: [10, 20, 30] }]}
      format={String}
    />,
  );
  const chart = screen.getByRole('slider', { name: 'Revenue' });
  expect(chart).toHaveAttribute('aria-valuetext', 'Wed: Revenue 30');
  await userEvent.tab();
  await userEvent.keyboard('{ArrowLeft}');
  expect(chart).toHaveAttribute('aria-valuetext', 'Tue: Revenue 20');
  await userEvent.keyboard('{Home}{ArrowLeft}');
  expect(chart).toHaveAttribute('aria-valuetext', 'Mon: Revenue 10');
});

describe('DashboardPage', () => {
  const data: DashboardData = {
    labels: ['1 Nov', '2 Nov'],
    lead: { label: 'Revenue', value: 300, previous: 200, unit: 'money', trend: [100, 200], before: [90, 110] },
    figures: [{ label: 'Orders', value: 12, previous: 10, unit: 'count', trend: [5, 7] }],
    flow: {
      title: 'Money in and out',
      series: [
        { name: 'In', values: [100, 200] },
        { name: 'Out', values: [50, 60] },
      ],
    },
    mix: {
      title: 'Invoices',
      parts: [
        { label: 'Paid', value: 300 },
        { label: 'Overdue', value: 100 },
      ],
    },
    rankings: [{ title: 'Top products', rows: [] }],
    attention: [],
  };
  const show = (load: () => Promise<DashboardData>) =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <DashboardPage format={format} load={load} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

  it('shows the figure, the shares and the same data as a table', async () => {
    show(() => Promise.resolve(data));
    expect(await screen.findByText('+50%')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('Nothing is waiting')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show Revenue as a table' }));
    expect(screen.getByRole('rowheader', { name: '2 Nov' })).toBeInTheDocument();
  });

  it('asks for the chosen period', async () => {
    const load = vi.fn(() => Promise.resolve(data));
    show(load);
    await userEvent.click(screen.getByRole('button', { name: '90 days' }));
    expect(load).toHaveBeenLastCalledWith('90d', expect.any(AbortSignal));
    expect(screen.getByRole('button', { name: '90 days' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('says when it cannot load', async () => {
    show(() => Promise.reject(new Error('down')));
    expect((await screen.findAllByRole('button', { name: 'Try again' })).length).toBeGreaterThan(0);
  });
});
