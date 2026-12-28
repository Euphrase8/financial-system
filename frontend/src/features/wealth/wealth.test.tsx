import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import type { Me } from '@/features/identity/api';
import { RequireSession } from '@/features/identity/RequireSession';
import type { Transaction } from '@/features/ledger/api';
import { useEntries } from '@/features/ledger/entry-context';
import { EntryProvider } from '@/features/ledger/EntryProvider';
import { newDraft, usesSetAside } from '@/features/ledger/entry';
import { account, category, entry } from '@/features/ledger/fixtures';
import { serve } from '@/test/server';
import type { Debt, Goal, Investment, Step } from './api';
import { GoalPage } from './GoalPage';
import { InvestmentPage } from './InvestmentPage';
import { WealthPage } from './WealthPage';
import { distribute, netWorth } from './wealth';

const me: Me = {
  id: 'u1', name: 'Asha Juma', email: 'asha@example.com', currency: 'TZS', time_zone: 'Africa/Dar_es_Salaam',
  daily_limit: 1_500_000, emergency_minimum: 0, setup_completed_at: '2026-12-01T08:00:00Z', created_at: '2026-12-01T08:00:00Z', email_verified: true, two_step: false,
};
const goal: Goal = {
  id: 'akiba', name: 'Emergency', target: 100_000_000, target_on: null, archived_at: null, held: 20_000_000,
  accounts: [{ account_id: 'crdb', name: 'CRDB', amount: 20_000_000 }], finish_on: '2027-04-25', moves: [],
};
const land: Investment = {
  id: 'land', title: 'Land in Kigamboni', kind: 'land', target: null, note: '', archived_at: null, paid_in: 200_000_000, money_back: 0,
  set_aside: 0, accounts: [], value: 350_000_000, valued_on: '2026-06-01', left: null, valuations: [], moves: [],
};
const debt: Debt = {
  id: 'juma', person: 'Juma', direction: 'lent', due_on: '2026-01-01', note: '', archived_at: null, amount: 10_000_000, repaid: 4_000_000, outstanding: 6_000_000,
};
const steps: Step[] = [
  { goal_id: 'akiba', investment_id: null, name: 'Emergency', mode: 'fixed', value: 20_000_000 },
  { goal_id: null, investment_id: 'land', name: 'Land in Kigamboni', mode: 'percent', value: 1500 },
];

const reads = (values: Record<string, unknown> = {}) => {
  const data: Record<string, unknown> = {
    '/me': me, '/accounts': [account({ balance: 100_000_000, set_aside: 20_000_000, free: 80_000_000 })],
    '/categories': [category(), category({ id: 'salary', name: 'Salary', direction: 'in' })],
    '/goals': [goal], '/goals/akiba': goal, '/investments': [land], '/investments/land': land, '/debts': [debt],
    '/distribution-rules': { salary: steps, income: [] }, '/plan/items': [], ...values,
  };
  return {
    'GET /transactions': () => ({ data: [], days: [], total: 0, page: 1, limit: 30 }),
    ...Object.fromEntries(Object.entries(data).map(([path, value]) => [`GET ${path}`, () => ({ data: value })])),
  };
};

function open(path = '/wealth') {
  const propose = (amount: number, kind: 'salary' | 'income') => (kind === 'salary' ? distribute(amount, steps) : []);
  const page = (element: React.ReactNode) => <EntryProvider propose={propose}>{element}</EntryProvider>;
  const router = createMemoryRouter(
    [{
      element: <RequireSession />,
      children: [
        { path: '/receive', element: page(<AddSalary />) },
        { path: '/wealth', element: page(<WealthPage />) },
        { path: '/wealth/goals/:id', element: page(<GoalPage />) },
        { path: '/wealth/investments/:id', element: page(<InvestmentPage />) },
      ],
    }],
    { initialEntries: [path] },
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

test('the steps run in order, and percents are whole shillings of the full income', () => {
  expect(distribute(200_000_000, steps).map(({ amount }) => amount)).toEqual(['200000', '300000']);
  expect(distribute(22_000_000, steps).map(({ amount }) => amount)).toEqual(['200000', '20000']);
  expect(distribute(33_333, [{ ...steps[1]!, value: 1050 }]).map(({ amount }) => amount)).toEqual(['34']);
  expect(distribute(1_000_000_000_000_000, [{ ...steps[1]!, value: 10_000 }]).map(({ amount }) => amount)).toEqual(['10000000000000']);
});

test('net worth leaves out archived investments and takes away what is owed', () => {
  const owed: Debt = { ...debt, id: 'bank', direction: 'borrowed', outstanding: 5_000_000 };
  expect(netWorth([account({ balance: 100 })], [land, { ...land, archived_at: '2026-01-01' }], [debt, owed])).toEqual({
    money: 100, invested: 350_000_000, owedToYou: 6_000_000, youOwe: 5_000_000, total: 351_000_100,
  });
});

test('an expense that needs set-aside money says how much', () => {
  const accounts = [account({ id: 'crdb', name: 'CRDB', balance: 100_000, set_aside: 40_000, free: 60_000 })];
  const draft = newDraft('Africa/Dar_es_Salaam', { amount: '700', account: 'crdb' });
  expect(usesSetAside(draft, accounts)).toEqual({ name: 'CRDB', amount: 10_000 });
  expect(usesSetAside({ ...draft, amount: '600' }, accounts)).toBeUndefined();
});

test('the page shows net worth, akiba, investments and late debts', async () => {
  serve(reads());
  open();
  expect(await screen.findByRole('region', { name: 'Net worth' })).toHaveTextContent('4,560,000');
  expect(screen.getByRole('region', { name: 'Akiba' })).toHaveTextContent('Expected 25 Apr 2027');
  expect(screen.getByRole('region', { name: 'Investments' })).toHaveTextContent('2,000,000 paid in');
  expect(screen.getByRole('region', { name: 'Debts' })).toHaveTextContent('Late since 1 Jan 2026');
});

test('a new person is asked to start', async () => {
  serve(reads({ '/goals': [], '/investments': [], '/debts': [] }));
  open();
  expect(await screen.findByRole('button', { name: 'Add the first' })).toBeInTheDocument();
});

test('a goal sets money aside, and shows why it was refused', async () => {
  const server = serve({
    ...reads(),
    'POST /goals/akiba/moves': () => Response.json({ error: { code: 'invalid', message: 'Check', fields: { amount: 'Only 800,000 is free in CRDB' } } }, { status: 422 }),
  });
  const { user } = open('/wealth/goals/akiba');
  await user.click(await screen.findByRole('button', { name: 'Set aside' }));
  const dialog = await screen.findByRole('dialog');
  await user.type(within(dialog).getByLabelText('Amount'), '900000');
  await user.click(within(dialog).getByRole('button', { name: 'Set aside' }));
  expect(await within(dialog).findByText('Only 800,000 is free in CRDB')).toBeInTheDocument();
  expect(server.sent('POST /goals/akiba/moves')[0]).toMatchObject({ amount: 90_000_000, account_id: 'crdb' });
});

test('an investment is paid from an account', async () => {
  const server = serve({ ...reads(), 'POST /investments/land/payments': () => ({ data: land }) });
  const { user } = open('/wealth/investments/land');
  await user.click(await screen.findByRole('button', { name: 'Pay' }));
  const dialog = await screen.findByRole('dialog');
  await user.type(within(dialog).getByLabelText('Amount'), '500000');
  await user.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(server.sent('POST /investments/land/payments')).toHaveLength(1));
  expect(server.sent('POST /investments/land/payments')[0]).toMatchObject({ amount: 50_000_000, fee: 0, account_id: 'crdb' });
});

test('the rule shows an example and saves its order', async () => {
  const server = serve({ ...reads(), 'PUT /distribution-rules': () => ({ data: { salary: steps, income: [] } }) });
  const { user } = open();
  await user.click(await screen.findByRole('button', { name: 'Split income' }));
  expect(await screen.findByRole('region', { name: 'Example' })).toHaveTextContent('Free to spend650,000');
  await user.click(screen.getByRole('button', { name: 'Move step 2 up' }));
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(server.sent('PUT /distribution-rules')).toHaveLength(1));
  expect(server.sent('PUT /distribution-rules')[0]).toEqual({
    applies_to: 'salary',
    steps: [{ goal_id: '', investment_id: 'land', mode: 'percent', value: 1500 }, { goal_id: 'akiba', investment_id: '', mode: 'fixed', value: 20_000_000 }],
  });
});

function AddSalary() {
  const { add } = useEntries();
  return <button onClick={() => add({ type: 'income', category: 'salary', account: 'crdb' })}>Receive</button>;
}

test('a salary proposes what to set aside, and it can be changed or switched off', async () => {
  const server = serve({ ...reads(), 'POST /transactions': (body) => ({ data: entry(body as Partial<Transaction>) }) });
  const { user } = open('/receive');
  await user.click(await screen.findByRole('button', { name: 'Receive' }));
  await user.type(await screen.findByLabelText('Amount'), '2000000');
  const shares = await screen.findByRole('region', { name: 'Set aside' });
  expect(shares).toHaveTextContent('Free to spend1,500,000');
  await user.clear(within(shares).getByLabelText('Emergency'));
  await user.type(within(shares).getByLabelText('Emergency'), '1800000');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('This sets aside more than the income')).toBeInTheDocument();
  await user.clear(within(shares).getByLabelText('Emergency'));
  await user.type(within(shares).getByLabelText('Emergency'), '100000');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(server.sent('POST /transactions')).toHaveLength(1));
  expect(server.sent('POST /transactions')[0]).toMatchObject({ distribution: [{ goal_id: 'akiba', amount: 10_000_000 }, { investment_id: 'land', amount: 30_000_000 }] });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 3000 });

  await user.click(screen.getByRole('button', { name: 'Receive' }));
  await user.type(await screen.findByLabelText('Amount'), '2000000');
  await user.click(await screen.findByRole('switch', { name: 'Set aside from this income' }));
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(server.sent('POST /transactions')).toHaveLength(2));
  expect(server.sent('POST /transactions')[1]).not.toHaveProperty('distribution');
});
