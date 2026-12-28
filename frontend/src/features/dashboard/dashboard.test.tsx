import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import type { Me } from '@/features/identity/api';
import { RequireSession } from '@/features/identity/RequireSession';
import { EntryProvider } from '@/features/ledger/EntryProvider';
import { account, category } from '@/features/ledger/fixtures';
import { setAmountsHidden, useAmountsHidden } from '@/lib/privacy';
import { refuse, serve } from '@/test/server';
import type { Analytics, Home, MonthSpending } from './api';
import { HomePage } from './HomePage';
import { noticeOf } from './home';
import { ordinal, sharesOf } from './spending';

const me: Me = {
  id: 'u1', name: 'Asha Juma', email: 'asha@example.com', currency: 'TZS', time_zone: 'Africa/Dar_es_Salaam',
  daily_limit: 1_500_000, emergency_minimum: 0, setup_completed_at: '2026-12-01T08:00:00Z', created_at: '2026-12-01T08:00:00Z', email_verified: true, two_step: false,
};
const home: Home = {
  today: '2026-12-28', free_to_spend: 12_500_000, total: 170_000_000, set_aside: 20_000_000, emergency: 50_000_000, daily_limit: 1_500_000,
  spent_today: 1_950_000, left_today: -450_000, lowest: { on: '2027-01-24', free: 62_500_000 }, next_step: null,
  warnings: [
    { kind: 'late_bill', id: 'net', title: 'Internet', on: '2026-12-20', amount: 7_000_000 },
    { kind: 'unexplained', id: 'crdb', title: 'CRDB', on: '2026-12-27', amount: -300_000 },
  ],
  payday: { on: '2027-01-25', days: 28, title: 'Salary', amount: 200_000_000 },
  bills: [{
    id: 'net', kind: 'bill', title: 'Internet', amount: 7_000_000, schedule: 'monthly', due_day: 20, due_on: null, starts_on: '2026-12-01', ends_on: null,
    confirmed: true, account_id: null, category_id: null, archived_at: null,
    month: { period: '2026-12', due_on: '2026-12-20', status: 'late', expected: 7_000_000, actual: null, difference: null, transaction_id: null },
  }],
  accounts: [account({ id: 'crdb', name: 'CRDB', balance: 170_000_000 })],
  month: { period: '2026-12', income: 200_000_000, spent: 5_050_000, fees: 50_000, fees_id: 'fees', sources: [], spending: [{ id: 'food', name: 'Food', amount: 5_000_000 }] },
  goals: [], investments: [],
};

const analytics: Analytics = {
  from: '2026-12-01', to: '2026-12-28', income: 200_000_000, spent: 5_050_000, fees: 50_000, fees_id: 'fees', sources: [],
  spending: [{ id: 'food', name: 'Food', amount: 5_000_000 }], before: { income: 100_000_000, spent: 10_100_000 },
  balances: [{ on: '2026-12-27', balance: 160_000_000 }, { on: '2026-12-28', balance: 170_000_000 }],
  spans: [{ from: '2026-12-15', to: '2026-12-21', income: 200_000_000, spent: 0 }, { from: '2026-12-22', to: '2026-12-28', income: 0, spent: 5_050_000 }],
};

const months: MonthSpending[] = [
  { period: '2026-12', spent: 5_050_000, days: Array.from({ length: 28 }, (_, index) => (index === 27 ? 5_050_000 : 0)) },
  { period: '2026-11', spent: 9_000_000, days: Array.from({ length: 30 }, (_, index) => (index === 2 ? 2_000_000 : index === 29 ? 7_000_000 : 0)) },
];

/** The width decides between the two Homes. */
const screenIs = (desk: boolean) => {
  window.matchMedia = vi.fn((query: string) => ({ matches: desk && query.includes('min-width'), addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as MediaQueryList);
};

function Frame() {
  return (
    <EntryProvider propose={() => []}>
      <Outlet key={String(useAmountsHidden())} />
    </EntryProvider>
  );
}

function open(answer: () => unknown = () => ({ data: home })) {
  serve({
    'GET /me': () => ({ data: me }), 'GET /dashboard': answer, 'GET /dashboard/analytics': () => ({ data: analytics }), 'GET /dashboard/spending': () => ({ data: months }), 'GET /accounts': () => ({ data: home.accounts }), 'GET /categories': () => ({ data: [category()] }),
    'GET /plan/items': () => ({ data: [] }), 'GET /capture/messages': () => ({ data: [] }),
  });
  const router = createMemoryRouter([{ element: <RequireSession />, children: [{ element: <Frame />, children: [{ path: '/', element: <HomePage /> }] }] }]);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  setAmountsHidden(false);
  screenIs(true);
});

test('leads with what is free, then what needs the person', async () => {
  open();
  const lead = await screen.findByRole('region', { name: 'Free to spend' });
  expect(within(lead).getByText('125,000')).toBeVisible();
  expect(within(lead).getByRole('link', { name: '1,700,000' })).toHaveAttribute('href', '/accounts');
  expect(within(lead).getByText('Over today')).toBeVisible();
  const needs = screen.getByRole('region', { name: 'Needs you' });
  expect(within(needs).getByRole('link', { name: /Internet is late/ })).toHaveAttribute('href', '/plan?month=2026-12');
  expect(within(needs).getByRole('link', { name: /CRDB did not match/ })).toHaveTextContent('3,000 missing');
  expect(screen.getByText('28 days to payday')).toBeVisible();
});

test('opens the entries behind a category', async () => {
  open();
  expect(await screen.findByRole('link', { name: 'Food' })).toHaveAttribute('href', '/activity?category_id=food&from=2026-12-01&to=2026-12-28');
});

test('charts one period, compares it, and gives the numbers as a table', async () => {
  open();
  const flow = await screen.findByRole('region', { name: 'In and out' });
  expect(await within(flow).findByText('+100%')).toBeVisible();
  expect(within(flow).getByText('-50%')).toBeVisible();
  expect(within(flow).getByText('97% of income')).toBeVisible();
  await userEvent.click(within(flow).getByRole('button', { name: 'Show In and out as a table' }));
  expect(within(flow).getByRole('row', { name: '15 Dec 2,000,000 0' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: '12 months' }));
  expect(screen.getByRole('button', { name: '12 months' })).toHaveAttribute('aria-pressed', 'true');
});

test('pays a bill with the filled form', async () => {
  open();
  await userEvent.click(await screen.findByRole('button', { name: 'Pay Internet' }));
  expect(within(await screen.findByRole('dialog')).getByDisplayValue('70,000')).toBeVisible();
});

test('hides every amount and remembers it', async () => {
  open();
  await userEvent.click(await screen.findByRole('button', { name: 'Hide amounts' }));
  expect(screen.queryByText(/1,700,000|125,000|70,000/)).not.toBeInTheDocument();
  expect(localStorage.getItem('hide-amounts')).toBe('yes');
  await userEvent.click(screen.getByRole('button', { name: 'Show amounts' }));
  expect(screen.getAllByText('1,700,000')[0]).toBeVisible();
});

test('leads a new person to the next step', async () => {
  open(() => ({ data: { ...home, next_step: 'salary', warnings: [], bills: [], payday: null } }));
  expect(await screen.findByRole('button', { name: 'Add salary' })).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Bills' })).not.toBeInTheDocument();
});

test('offers to try again', async () => {
  open(() => refuse(500, 'Something failed on our side. Try again.'));
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeVisible();
});

test('says each warning in plain words', () => {
  expect(noticeOf({ kind: 'below_zero', id: 'a', title: 'Cash', on: '', amount: -100_000 })).toMatchObject({ text: 'Cash is below zero', to: '/accounts/a' });
  expect(noticeOf({ kind: 'short_ahead', id: '', title: '', on: '2027-01-24', amount: 100_000 }).detail).toBe('1,000 on 24 Jan');
  expect(noticeOf({ kind: 'late_income', id: 's', title: 'Salary', on: '2026-12-25', amount: 1 }).detail).toBe('Expected 25 Dec');
});

describe('on a phone', () => {
  beforeEach(() => screenIs(false));

  test('leads with what is free to spend and hides every amount', async () => {
    open();
    const card = await screen.findByRole('region', { name: 'Free to spend' });
    expect(within(card).getByText('125,000')).toBeVisible();
    expect(within(card).getByRole('link', { name: /Over today/ })).toHaveAttribute('href', '/activity?type=expense&from=2026-12-28&to=2026-12-28');
    expect(screen.getByRole('link', { name: 'All money 1,700,000' })).toHaveAttribute('href', '/accounts');
    await userEvent.click(within(card).getByRole('button', { name: 'Hide amounts' }));
    expect(screen.queryByText(/1,700,000|125,000/)).not.toBeInTheDocument();
  });

  test('compares with the same day of the month before', async () => {
    open();
    const pace = await screen.findByRole('group', { name: 'This month' });
    // 50,500 now, 20,000 by 28 November.
    expect(within(pace).getByText('30,500 more')).toBeVisible();
    expect(within(pace).getByRole('slider')).toHaveAttribute('aria-valuetext', '28: Dec 50,500, Nov 20,000');
    const all = screen.getByRole('group', { name: 'Months' });
    await userEvent.click(within(all).getByRole('button', { name: 'November, 90,000 spent' }));
    expect(within(all).getByText('90,000')).toBeVisible();
    expect(within(all).getByRole('link', { name: 'Entries' })).toHaveAttribute('href', '/activity?type=expense&from=2026-11-01&to=2026-11-30');
  });

  test('opens the entries of a category', async () => {
    open();
    const card = await screen.findByRole('group', { name: 'Categories' });
    expect(within(card).getByRole('link', { name: 'Food 50,000' })).toHaveAttribute('href', '/activity?category_id=food&from=2026-12-01&to=2026-12-28');
  });

  test('starts an entry from an action, and lists the rest', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'More' }));
    const sheet = await screen.findByRole('dialog', { name: 'Everything you can do' });
    expect(within(sheet).getByRole('button', { name: 'Investments' })).toBeVisible();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Receive' }));
    expect(await screen.findByLabelText('Amount')).toBeVisible();
  });

  test('gathers what needs the person, and the profile', async () => {
    open();
    await screen.findByRole('region', { name: 'Free to spend' });
    await userEvent.click(screen.getByRole('button', { name: 'Notices' }));
    expect(within(await screen.findByRole('dialog', { name: 'Notices' })).getByRole('link', { name: /Internet is late/ })).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(await screen.findByRole('button', { name: 'Profile' }));
    const profile = await screen.findByRole('dialog', { name: 'Profile' });
    expect(within(profile).getByText('Asha Juma')).toBeVisible();
    expect(within(profile).getByRole('link', { name: /Security/ })).toHaveAttribute('href', '/settings?view=security');
  });
});

test('shares add up to all spending, however many categories there are', () => {
  const spending = [50, 40, 30, 20, 10, 5].map((amount, index) => ({ id: String(index), name: `C${index}`, amount }));
  const shares = sharesOf({ ...home.month, spent: 160, fees: 5, spending });
  expect(shares.map(({ amount }) => amount)).toEqual([50, 40, 30, 20, 20]);
  expect(shares.reduce((sum, { part }) => sum + part, 0)).toBeCloseTo(1);
  expect(sharesOf({ ...home.month, spent: 0 })).toEqual([]);
  expect([1, 2, 3, 11, 22, 28].map(ordinal)).toEqual(['1st', '2nd', '3rd', '11th', '22nd', '28th']);
});
