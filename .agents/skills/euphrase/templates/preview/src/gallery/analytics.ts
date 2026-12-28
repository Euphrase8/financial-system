import type { DashboardData, LoadDashboard, Range } from '@/features/dashboard/api';

/** Invented figures for the preview, ending 30 November 2026. */
const DAYS = 731;
const END = Date.UTC(2026, 10, 30);
const DAY = 86_400_000;
const products = { 'Maize flour 25kg': 0.31, 'Cooking oil 20L': 0.25, 'Sugar 50kg': 0.19, 'Rice 25kg': 0.15, 'Tea leaves 1kg': 0.1 };
const branches = { 'Dar es Salaam': 0.38, Arusha: 0.22, Mwanza: 0.18, Dodoma: 0.13, Mbeya: 0.09 };

function noise(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43_758.5453;
  return value - Math.floor(value);
}

interface Day {
  date: Date;
  money: number;
  orders: number;
  out: number;
}

const days: Day[] = Array.from({ length: DAYS }, (_, index) => {
  const date = new Date(END - (DAYS - 1 - index) * DAY);
  const weekday = [0.55, 0.95, 1, 1.02, 1.08, 1.25, 1.15][date.getUTCDay()] ?? 1;
  const growth = 1 + index / 620 + Math.sin(index / 34 + 1) * 0.06;
  const orders = Math.round(42 * weekday * growth * (0.86 + noise(index) * 0.28));
  const money = Math.round(orders * (46_000 + noise(index + 900) * 14_000));
  return { date, orders, money, out: Math.round(money * (0.52 + noise(index + 400) * 0.22)) };
});

const add = (list: Day[], key: 'money' | 'orders' | 'out') => list.reduce((sum, day) => sum + day[key], 0);
const label = (date: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(date);

/** Equal buckets for the period and the one before it. */
function slice(range: Range): { now: Day[][]; before: Day[][]; labels: string[] } {
  if (range === '12m') {
    const months = new Map<string, Day[]>();
    for (const day of days) {
      const month = day.date.toISOString().slice(0, 7);
      months.set(month, [...(months.get(month) ?? []), day]);
    }
    const list = [...months.values()].slice(-24);
    const now = list.slice(12);
    return {
      now,
      before: list.slice(0, 12),
      labels: now.map(([first]) => label(first?.date ?? new Date(END), { month: 'short', year: 'numeric' })),
    };
  }
  const [buckets, size] = { '7d': [7, 1], '30d': [30, 1], '90d': [13, 7] }[range] as [number, number];
  const cut = (end: number) =>
    Array.from({ length: buckets }, (_, index) => {
      const from = end - (buckets - index) * size;
      return days.slice(from, from + size);
    });
  const now = cut(DAYS);
  return {
    now,
    before: cut(DAYS - buckets * size),
    labels: now.map(([first]) => label(first?.date ?? new Date(END), { day: 'numeric', month: 'short' })),
  };
}

function build(range: Range, base: string): DashboardData {
  const { now, before, labels } = slice(range);
  const [all, old] = [now.flat(), before.flat()];
  const total = add(all, 'money');
  const oldTotal = add(old, 'money');
  const average = (list: Day[]) => Math.round(add(list, 'money') / Math.max(1, add(list, 'orders')));
  const seed = all.length;
  const overdue = Math.round(total * (0.05 + noise(seed) * 0.03));
  const pending = Math.round(total * (0.13 + noise(seed + 1) * 0.06));
  const split = (weights: Record<string, number>, to: string) =>
    Object.entries(weights).map(([name, weight]) => ({ label: name, value: Math.round(total * weight), to: `${base}/${to}` }));

  return {
    labels,
    lead: {
      label: 'Revenue',
      value: total,
      previous: oldTotal,
      unit: 'money',
      trend: now.map((days) => add(days, 'money')),
      before: before.map((days) => add(days, 'money')),
    },
    figures: [
      {
        label: 'Orders',
        value: add(all, 'orders'),
        previous: add(old, 'orders'),
        unit: 'count',
        trend: now.map((days) => add(days, 'orders')),
      },
      { label: 'Average order', value: average(all), previous: average(old), unit: 'money', trend: now.map(average) },
      {
        label: 'Expenses',
        value: add(all, 'out'),
        previous: add(old, 'out'),
        unit: 'money',
        downIsGood: true,
        trend: now.map((days) => add(days, 'out')),
      },
    ],
    flow: {
      title: 'Money in and out',
      series: [
        { name: 'In', values: now.map((days) => add(days, 'money')) },
        { name: 'Out', values: now.map((days) => add(days, 'out')) },
      ],
    },
    mix: {
      title: 'Invoices by status',
      parts: [
        { label: 'Paid', value: total - pending - overdue, to: `${base}/finance/invoices` },
        { label: 'Pending', value: pending, to: `${base}/finance/invoices` },
        { label: 'Overdue', value: overdue, to: `${base}/finance/invoices` },
      ],
    },
    rankings: [
      { title: 'Top products', rows: split(products, 'inventory/products') },
      { title: 'Sales by branch', rows: split(branches, 'reports/sales-report') },
    ],
    attention: [
      { label: 'Overdue invoices', count: 14, to: `${base}/finance/invoices` },
      { label: 'Products low on stock', count: 8, to: `${base}/inventory/stock-levels` },
      { label: 'Purchase orders to approve', count: 5, to: `${base}/inventory/purchase-orders` },
      { label: 'Leave requests', count: 3, to: `${base}/people/leave` },
      { label: 'Returns to check', count: 2, to: `${base}/sales/returns` },
    ],
  };
}

export const previewDashboard =
  (base: string): LoadDashboard =>
  async (range) => {
    await new Promise((resolve) => setTimeout(resolve, 700));
    return build(range, base);
  };
