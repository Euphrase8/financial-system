import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import type { Me } from '@/features/identity/api';
import { RequireSession } from '@/features/identity/RequireSession';
import { refuse, serve } from '@/test/server';
import { AccountPage } from './AccountPage';
import { AccountsPage } from './AccountsPage';
import { ActivityPage } from './ActivityPage';
import type { EntryBody, Transaction } from './api';
import { useEntries } from './entry-context';
import { EntryProvider } from './EntryProvider';
import { account, category, entry } from './fixtures';
import { SetupPage } from './SetupPage';

const me: Me = {
  id: 'u1', name: 'Asha Juma', email: 'asha@example.com', currency: 'TZS', time_zone: 'Africa/Dar_es_Salaam',
  daily_limit: 0, emergency_minimum: 0, setup_completed_at: '2026-12-01T08:00:00Z', created_at: '2026-12-01T08:00:00Z',
};
const accounts = [account(), account({ id: 'mpesa', name: 'M-Pesa', kind: 'mobile', balance: 1_000_000 })];
const list = (data: Transaction[], total = data.length) => ({ data, days: [{ on: '2026-12-20', change: -1_500_000 }], total, page: 1, limit: 30 });
const reads = {
  'GET /me': () => ({ data: me }),
  'GET /accounts': () => ({ data: accounts }),
  'GET /categories': () => ({ data: [category(), category({ id: 'salary', name: 'Salary', direction: 'in' })] }),
  'GET /transactions': () => list([entry({ payee: 'Duka' })]),
};

function Frame() {
  const { add } = useEntries();
  return (
    <>
      <button type="button" onClick={() => add()}>
        Open form
      </button>
      <Outlet />
    </>
  );
}

function open(path: string) {
  const inside = { element: <EntryProvider><Frame /></EntryProvider>, children: [
    { path: '/accounts', element: <AccountsPage /> },
    { path: '/accounts/:id', element: <AccountPage /> },
    { path: '/activity', element: <ActivityPage /> },
  ] };
  const router = createMemoryRouter(
    [{ element: <RequireSession />, children: [inside, { path: '/setup', element: <SetupPage /> }, { path: '/', element: 'Home' }] }],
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

test('an expense needs an amount, a category and Save', async () => {
  const server = serve({ ...reads, 'POST /transactions': (body) => ({ data: entry(body as Partial<Transaction>) }) });
  const { user } = open('/accounts');
  await screen.findByText('Money in all accounts');
  await user.click(screen.getByRole('button', { name: 'Open form' }));
  expect(screen.getByLabelText('Amount')).toHaveFocus();
  await user.keyboard('15000');
  await user.click(screen.getByLabelText('Category'));
  await user.click(await screen.findByRole('option', { name: 'Food' }));
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add' })).not.toBeInTheDocument(), { timeout: 3000 });
  const [body] = server.sent('POST /transactions') as EntryBody[];
  expect(body).toMatchObject({ type: 'expense', amount: 1_500_000, account_id: 'crdb', category_id: 'food' });
  expect(body?.client_id).toMatch(/^[0-9a-f-]{36}$/);
});

test('a retry after a lost connection repeats the same client ID', async () => {
  let tries = 0;
  const server = serve({
    ...reads,
    'POST /transactions': (body) => {
      if (++tries === 1) throw new TypeError('offline');
      return { data: entry(body as Partial<Transaction>) };
    },
  });
  const { user } = open('/accounts');
  await screen.findByText('Money in all accounts');
  await user.click(screen.getByRole('button', { name: 'Open form' }));
  await user.keyboard('500');
  await user.click(screen.getByLabelText('Category'));
  await user.click(await screen.findByRole('option', { name: 'Food' }));
  const save = screen.getByRole('button', { name: 'Save' });
  await user.click(save);
  expect(await screen.findByRole('alert')).toHaveTextContent('No connection');
  await waitFor(() => expect(save).toHaveAttribute('data-state', 'idle'), { timeout: 3000 });
  await user.click(save);
  await waitFor(() => expect(server.sent('POST /transactions')).toHaveLength(2));
  const [first, second] = server.sent('POST /transactions') as EntryBody[];
  expect(second?.client_id).toBe(first?.client_id);
});

test('a used reference is explained at its field', async () => {
  const message = 'QX1 is already recorded: CRDB, Duka, 20 December 2026';
  serve({ ...reads, 'POST /transactions': () => refuse(409, message, { reference: message }) });
  const { user } = open('/accounts');
  await screen.findByText('Money in all accounts');
  await user.click(screen.getByRole('button', { name: 'Open form' }));
  await user.keyboard('500');
  await user.click(screen.getByLabelText('Category'));
  await user.click(await screen.findByRole('option', { name: 'Food' }));
  await user.click(screen.getByRole('button', { name: 'More' }));
  await user.type(screen.getByLabelText('Reference'), 'QX1');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.getByLabelText('Reference')).toHaveAccessibleDescription(message));
});

test('an entry opens, and Correct starts from what was recorded', async () => {
  const server = serve({ ...reads, 'PUT /transactions/t1': (body) => ({ data: entry(body as Partial<Transaction>) }) });
  const { user } = open('/activity');
  await user.click(await screen.findByRole('button', { name: /Duka/ }));
  await user.click(screen.getByRole('button', { name: 'Correct' }));
  const amount = await screen.findByLabelText('Amount');
  expect(amount).toHaveValue('15,000');
  await user.clear(amount);
  await user.type(amount, '50000');
  await user.click(screen.getByRole('button', { name: 'Save correction' }));
  await waitFor(() => expect(server.sent('PUT /transactions/t1')).toHaveLength(1));
  expect(server.sent('PUT /transactions/t1')[0]).toMatchObject({ amount: 5_000_000, occurred_at: '2026-12-20T09:00:00Z', payee: 'Duka' });
});

test('cancelling an entry asks first', async () => {
  const server = serve({ ...reads, 'POST /transactions/t1/void': () => ({ data: entry({ voided_at: '2026-12-28T09:00:00Z' }) }) });
  const { user } = open('/activity');
  await user.click(await screen.findByRole('button', { name: /Duka/ }));
  await user.click(screen.getByRole('button', { name: 'Cancel entry' }));
  const question = await screen.findByRole('alertdialog');
  expect(server.sent('POST /transactions/t1/void')).toHaveLength(0);
  await user.click(within(question).getByRole('button', { name: 'Cancel entry' }));
  await waitFor(() => expect(server.sent('POST /transactions/t1/void')).toHaveLength(1));
});

test('search and filters go to the server and stay in the address', async () => {
  const server = serve({ ...reads, 'GET /transactions': (_, url) => list(url.searchParams.get('q') ? [] : [entry()]) });
  const { user, router } = open('/activity?type=expense');
  await screen.findByRole('button', { name: /Food/ });
  await user.type(screen.getByRole('textbox', { name: 'Search entries' }), 'luku{Enter}');
  expect(await screen.findByText('Nothing matches')).toBeInTheDocument();
  expect(server.calls.at(-1)?.url.search).toBe('?q=luku&type=expense&page=1');
  await user.click(screen.getByRole('button', { name: 'Clear search and filters' }));
  await screen.findByRole('button', { name: /Food/ });
  expect(router.state.location.search).toBe('');
});

test('a check that is off leads to the missing entry', async () => {
  serve({
    ...reads,
    'POST /accounts/crdb/checks': () => ({ data: { id: 'c1', actual: 49_700_000, balance: 50_000_000, difference: -300_000, checked_at: '2026-12-28T09:00:00Z' } }),
  });
  const { user } = open('/accounts/crdb');
  await user.click(await screen.findByRole('button', { name: 'Check balance' }));
  await user.keyboard('497000');
  await user.click(screen.getByRole('button', { name: 'Compare' }));
  expect(await screen.findByText('left the account without a record')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Add the missing entry' }));
  expect(await screen.findByLabelText('Amount')).toHaveValue('3,000');
});

test('setup creates the chosen accounts and then finishes', async () => {
  const fresh = { ...me, setup_completed_at: null };
  const server = serve({
    ...reads,
    'GET /me': () => ({ data: fresh }),
    'GET /accounts': () => ({ data: [] }),
    'POST /accounts': () => ({ data: account() }),
    'PATCH /me': () => ({ data: me }),
  });
  const { user } = open('/setup');
  await user.click(await screen.findByRole('button', { name: 'Continue' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Choose at least one');
  await user.click(screen.getByLabelText('CRDB'));
  await user.click(screen.getByLabelText('Cash'));
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await user.type(await screen.findByLabelText('CRDB'), '1250000');
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await user.type(await screen.findByLabelText('Daily limit'), '15000');
  await user.click(screen.getByRole('button', { name: 'Start' }));
  await screen.findByText('Home', {}, { timeout: 3000 });
  expect(server.sent('POST /accounts')).toMatchObject([
    { name: 'CRDB', kind: 'bank', provider: 'crdb', opening_balance: 125_000_000 },
    { name: 'Cash', kind: 'cash', provider: 'cash', opening_balance: 0 },
  ]);
  expect(server.sent('PATCH /me')).toMatchObject([{ setup_completed: true }]);
});
