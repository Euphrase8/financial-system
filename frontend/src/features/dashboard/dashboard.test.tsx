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
import type { Home } from './api';
import { HomePage } from './HomePage';
import { noticeOf } from './home';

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

function Frame() {
  return (
    <EntryProvider propose={() => []}>
      <Outlet key={String(useAmountsHidden())} />
    </EntryProvider>
  );
}

function open(answer: () => unknown = () => ({ data: home })) {
  serve({
    'GET /me': () => ({ data: me }), 'GET /dashboard': answer, 'GET /accounts': () => ({ data: home.accounts }), 'GET /categories': () => ({ data: [category()] }),
    'GET /plan/items': () => ({ data: [] }), 'GET /capture/messages': () => ({ data: [] }),
  });
  const router = createMemoryRouter([{ element: <RequireSession />, children: [{ element: <Frame />, children: [{ path: '/', element: <HomePage /> }] }] }]);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => setAmountsHidden(false));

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
  expect(await screen.findByRole('link', { name: 'Food' })).toHaveAttribute('href', '/activity?category_id=food&from=2026-12-01&to=2026-12-31');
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
