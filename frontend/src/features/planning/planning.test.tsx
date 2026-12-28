import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import type { Me } from '@/features/identity/api';
import { RequireSession } from '@/features/identity/RequireSession';
import { EntryProvider } from '@/features/ledger/EntryProvider';
import { account, category, entry } from '@/features/ledger/fixtures';
import { serve } from '@/test/server';
import type { Daily, MonthItem, MonthState } from './api';
import { moveMonth, totals } from './plan';
import { PlanPage } from './PlanPage';

const me: Me = {
  id: 'u1', name: 'Asha Juma', email: 'asha@example.com', currency: 'TZS', time_zone: 'Africa/Dar_es_Salaam',
  daily_limit: 1_500_000, emergency_minimum: 0, setup_completed_at: '2026-12-01T08:00:00Z', created_at: '2026-12-01T08:00:00Z', email_verified: true, two_step: false,
};
const daily: Daily = {
  limit: 1_500_000, spent_today: 400_000, left_today: 1_100_000, average: null, record_days: 0, prediction: 1_500_000,
  days: Array.from({ length: 14 }, (_, index) => ({ on: `2027-01-${String(index + 1).padStart(2, '0')}`, spent: index * 1000 })),
};

function planned(values: Partial<MonthItem>, month: Partial<MonthState> = {}): MonthItem {
  const amount = values.amount ?? 40_000_000;
  return {
    id: 'rent', kind: 'bill', title: 'Rent', amount, schedule: 'monthly', due_day: 5, due_on: null, starts_on: '2026-01-01', ends_on: null,
    confirmed: true, account_id: 'crdb', category_id: 'rent', archived_at: null,
    month: { period: '2027-01', due_on: '2027-01-05', status: 'upcoming', expected: amount, actual: null, difference: null, transaction_id: null, ...month },
    ...values,
  };
}
const rent = planned({});
const salary = planned(
  { id: 'salary', kind: 'salary', title: 'Salary', amount: 200_000_000, category_id: 'salary' },
  { status: 'done', actual: 190_000_000, difference: -10_000_000, transaction_id: 't1' },
);
const maybe = planned({ id: 'maybe', kind: 'income', title: 'Logo work', amount: 30_000_000, confirmed: false });

const reads = (items: MonthItem[]) => ({
  'GET /me': () => ({ data: me }),
  'GET /accounts': () => ({ data: [account({ id: 'mpesa', name: 'M-Pesa', kind: 'mobile' }), account()] }),
  'GET /categories': () => ({ data: [category(), category({ id: 'rent', name: 'Rent', is_daily: false }), category({ id: 'other', name: 'Other income', direction: 'in' })] }),
  'GET /transactions': () => ({ data: [], days: [], total: 0, page: 1, limit: 30 }),
  'GET /plan/items': () => ({ data: items }),
  'GET /plan/daily': () => ({ data: daily }),
});

function open() {
  const router = createMemoryRouter(
    [{ element: <RequireSession />, children: [{ path: '/plan', element: <EntryProvider><PlanPage /></EntryProvider> }] }],
    { initialEntries: ['/plan?month=2027-01'] },
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), router };
}

beforeEach(() => {
  localStorage.clear();
  window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

test('totals use real amounts, and leave out skipped and possible money', () => {
  const skipped = planned({ id: 'gym', title: 'Gym', amount: 5_000_000 }, { status: 'skipped' });
  expect(totals([rent, salary, maybe, skipped])).toEqual({
    income: { planned: 200_000_000, settled: 190_000_000, likely: 190_000_000 },
    bills: { planned: 40_000_000, settled: 0, likely: 40_000_000 },
    left: 150_000_000,
  });
  // Possible income that did arrive is real.
  const arrived: MonthItem = { ...maybe, month: { ...maybe.month, status: 'done', actual: 30_000_000 } };
  expect(totals([arrived]).left).toBe(30_000_000);
  expect(moveMonth('2026-12', 1)).toBe('2027-01');
});

test('the month shows planned and received, and what is only possible', async () => {
  serve(reads([rent, salary, maybe]));
  open();
  const income = await screen.findByRole('region', { name: 'Income' });
  expect(income).toHaveTextContent('1,900,000 received of 2,000,000');
  expect(within(income).getByText('100,000 less than 2,000,000')).toBeInTheDocument();
  expect(within(income).queryByText('Logo work')).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Possible income, not counted' })).toHaveTextContent('Logo work');
  expect(screen.getByRole('region', { name: 'Left after bills' })).toHaveTextContent('1,500,000');
  expect(await screen.findByText('left today')).toBeInTheDocument();
});

test('Pay opens a filled form that settles the month', async () => {
  const server = serve({ ...reads([rent]), 'POST /transactions': () => ({ data: entry({ amount: 40_000_000 }) }) });
  const { user } = open();
  await user.click(await screen.findByRole('button', { name: 'Pay Rent' }));
  expect(await screen.findByLabelText('Amount')).toHaveValue('400,000');
  expect(screen.getByText(/for January 2027/)).toHaveTextContent('Settles Rent for January 2027');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(server.sent('POST /transactions')).toHaveLength(1));
  expect(server.sent('POST /transactions')[0]).toMatchObject({
    type: 'expense', amount: 40_000_000, account_id: 'crdb', category_id: 'rent', plan_item_id: 'rent', period: '2027-01',
  });
  // Paying rent must not make Rent the category of the next lunch.
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 3000 });
  expect(localStorage.length).toBe(0);
});

test('a month can be skipped', async () => {
  const server = serve({ ...reads([rent]), 'POST /plan/items/rent/skip': () => ({ data: rent }) });
  const { user } = open();
  await user.click(await screen.findByRole('button', { name: 'More for Rent' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Skip this month' }));
  await waitFor(() => expect(server.sent('POST /plan/items/rent/skip')).toEqual([{ period: '2027-01' }]));
});

test('other income starts once, and can wait for confirmation', async () => {
  const server = serve({ ...reads([]), 'POST /plan/items': () => ({ data: maybe }) });
  const { user } = open();
  await screen.findByText('Nothing planned for January 2027');
  await user.click(screen.getByRole('button', { name: 'New' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Other income' }));
  await user.type(await screen.findByLabelText('Amount'), '300000');
  await user.type(screen.getByLabelText('Name'), 'Logo work');
  await user.click(screen.getByLabelText('This is confirmed'));
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.getByLabelText('Date')).toHaveAccessibleDescription('Choose a date'));
  expect(server.sent('POST /plan/items')).toHaveLength(0);
  await user.click(screen.getByLabelText('Date'));
  await user.click(await screen.findByRole('button', { name: 'Today' }));
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(server.sent('POST /plan/items')).toHaveLength(1));
  expect(server.sent('POST /plan/items')[0]).toMatchObject({ kind: 'income', schedule: 'once', confirmed: false, amount: 30_000_000, category_id: 'other' });
});
