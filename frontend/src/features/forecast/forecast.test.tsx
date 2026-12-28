import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import type { Me } from '@/features/identity/api';
import { RequireSession } from '@/features/identity/RequireSession';
import { EntryProvider } from '@/features/ledger/EntryProvider';
import { account, category } from '@/features/ledger/fixtures';
import { refuse, serve } from '@/test/server';
import type { Answer, Forecast, SavedQuestion } from './api';
import { BuyPage } from './BuyPage';
import { firstSafe, payWith, reminder, shortAnyway } from './forecast';
import { LastMonth } from './LastMonth';

const me: Me = {
  id: 'u1', name: 'Asha Juma', email: 'asha@example.com', currency: 'TZS', time_zone: 'Africa/Dar_es_Salaam',
  daily_limit: 1_500_000, emergency_minimum: 50_000_000, setup_completed_at: '2026-12-01T08:00:00Z', created_at: '2026-12-01T08:00:00Z', email_verified: true, two_step: false,
};
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: me.time_zone, dateStyle: 'short' }).format(new Date());
const basis = {
  today, free: 170_000_000, daily_use: 1_500_000, emergency: 50_000_000, late_bills: [], late_income: [], possible_income: [], next_income: null, monthly_change: 20_000_000,
};
const answer: Answer = {
  ...basis, title: 'Phone', amount: 80_000_000, fee: 0, buy_on: today, verdict: 'not_yet', target: { on: '2027-01-31', without: 202_000_000, with: 122_000_000 },
  lowest: { on: '2027-01-24', free: -17_500_000 }, lowest_without: { on: '2027-01-24', free: 62_500_000 }, max_now: 12_500_000, first_safe_on: '2027-02-25',
  accounts: [{ id: 'crdb', name: 'CRDB', free: 170_000_000, enough: true }], transfers: [],
  series: [{ on: today, without: 170_000_000, with: 90_000_000 }, { on: '2099-01-01', without: 168_500_000, with: 88_500_000 }],
};
const saved: SavedQuestion = {
  id: 'q1', title: 'Phone', amount: 80_000_000, fee: 0, buy_on: today, target_on: '2099-01-31', verdict: 'not_yet', created_at: '2026-12-28T09:00:00Z',
  verdict_today: 'not_yet', safe_from: '2027-02-25',
};
const forecast: Forecast = { ...basis, max_now: 12_500_000, lowest: answer.lowest_without, series: [], events: [], last_month: null };

function open(handlers: Parameters<typeof serve>[0] = {}, element = <BuyPage />) {
  const server = serve({
    'GET /me': () => ({ data: me }), 'GET /accounts': () => ({ data: [account({ id: 'crdb', name: 'CRDB', balance: 170_000_000, free: 170_000_000 })] }),
    'GET /categories': () => ({ data: [category()] }), 'GET /plan/items': () => ({ data: [] }), 'GET /forecast': () => ({ data: forecast }),
    'GET /forecast/checks': () => ({ data: [] }), 'POST /forecast/check': () => ({ data: answer }), ...handlers,
  });
  const router = createMemoryRouter([{ element: <RequireSession />, children: [{ path: '/buy', element: <EntryProvider propose={() => []}>{element}</EntryProvider> }] }], {
    initialEntries: ['/buy'],
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return server;
}

async function ask() {
  await userEvent.type(await screen.findByLabelText('Item'), 'Phone');
  await userEvent.type(screen.getByLabelText('Price'), '800000');
  await userEvent.click(screen.getByRole('button', { name: 'Check' }));
}

test('answers with the verdict, the figures and the first safe day, and saves nothing', async () => {
  const server = open();
  await ask();
  expect(await screen.findByText('Not yet')).toBeVisible();
  const figures = screen.getByRole('region', { name: 'Figures' });
  expect(within(figures).getByText('1,220,000')).toBeVisible();
  expect(within(figures).getByText('2,020,000 without buying')).toBeVisible();
  expect(within(figures).getByText('Lowest, on 24 Jan 2027').parentElement).toHaveTextContent('175,000');
  expect(within(figures).getByText('125,000')).toBeVisible();
  expect(within(figures).getByText('25 Feb 2027')).toBeVisible();
  expect(server.sent('POST /forecast/check')[0]).toMatchObject({ title: 'Phone', amount: 80_000_000, fee: 0, buy_on: today });
  expect(server.sent('POST /forecast/checks')).toHaveLength(0);
});

test('asks for the item and the price before it sends anything', async () => {
  const server = open();
  await userEvent.click(await screen.findByRole('button', { name: 'Check' }));
  expect(screen.getByText('Name the item')).toBeVisible();
  expect(screen.getByText('Type the price')).toBeVisible();
  expect(server.sent('POST /forecast/check')).toHaveLength(0);
});

test('shows what the server refuses beside its field', async () => {
  open({ 'POST /forecast/check': () => refuse(422, 'Check the highlighted fields', { target_on: 'Choose a day within one year' }) });
  await ask();
  expect(await screen.findByText('Choose a day within one year')).toBeVisible();
});

test('keeps the question on the list and removes it again', async () => {
  let list: SavedQuestion[] = [];
  const server = open({
    'GET /forecast/checks': () => ({ data: list }),
    'POST /forecast/checks': () => ((list = [saved]), { data: saved }),
    'DELETE /forecast/checks/q1': () => void (list = []),
  });
  await ask();
  await userEvent.click(await screen.findByRole('button', { name: 'Remind me on the first safe day' }));
  expect(await screen.findByText('Safe from 25 Feb 2027')).toBeVisible();
  expect(server.sent('POST /forecast/checks')[0]).toMatchObject({ title: 'Phone', client_id: expect.any(String) });
  await userEvent.click(screen.getByRole('button', { name: 'Remove Phone' }));
  await waitFor(() => expect(screen.queryByText('Safe from 25 Feb 2027')).not.toBeInTheDocument());
});

test('fills the entry form from the answer', async () => {
  open();
  await ask();
  await userEvent.click(await screen.findByRole('button', { name: 'Record purchase' }));
  expect(within(await screen.findByRole('dialog')).getByDisplayValue('800,000')).toBeVisible();
  expect(screen.queryByText('Not yet')).not.toBeInTheDocument();
});

test('compares last month with its prediction', async () => {
  open({ 'GET /forecast': () => ({ data: { ...forecast, last_month: { month: '2026-12', predicted: 165_500_000, actual: 164_000_000, made_at: '2026-12-28T09:00:00Z' } } }) }, <LastMonth />);
  const section = await screen.findByRole('region', { name: 'Prediction for last month' });
  expect(section).toHaveTextContent('Free at the end of December');
  expect(section).toHaveTextContent('1,655,000');
  expect(section).toHaveTextContent('15,000');
});

test('puts the answer into words', () => {
  expect(shortAnyway(answer)).toBeUndefined();
  expect(shortAnyway({ ...answer, lowest_without: { on: '2027-01-24', free: 100 } })).toContain('below your emergency minimum');
  expect(firstSafe({ ...answer, first_safe_on: null, monthly_change: -5_000_000 })).toBe('None within a year. Each month 50,000 more goes out than comes in.');
  expect(firstSafe({ ...answer, first_safe_on: today })).toBe('Today');
  const poor = [{ id: 'a', name: 'CRDB', free: 5_000_000, enough: false }, { id: 'b', name: 'Cash', free: 1_000_000, enough: false }];
  expect(payWith({ ...answer, accounts: poor })).toBe('740,000 more is needed in your accounts');
  expect(payWith({ ...answer, accounts: poor, transfers: [{ from_id: 'b', from: 'Cash', to_id: 'a', to: 'CRDB', amount: 500_000 }] })).toBe('Move 5,000 from Cash to CRDB');
  expect(reminder({ ...saved, verdict_today: 'safe' }).label).toBe('Safe to buy now');
});
