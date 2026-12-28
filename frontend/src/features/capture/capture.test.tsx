import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import type { Me } from '@/features/identity/api';
import { RequireSession } from '@/features/identity/RequireSession';
import { EntryProvider } from '@/features/ledger/EntryProvider';
import type { Transaction } from '@/features/ledger/api';
import { account, category } from '@/features/ledger/fixtures';
import { serve } from '@/test/server';
import type { Message } from './api';
import { CapturePage } from './CapturePage';
import { aloneDraft, draftOf, mergeOf, pasteSummary } from './messages';

const me: Me = {
  id: 'u1', name: 'Asha Juma', email: 'asha@example.com', currency: 'TZS', time_zone: 'Africa/Dar_es_Salaam',
  daily_limit: 0, emergency_minimum: 0, setup_completed_at: '2026-12-01T08:00:00Z', created_at: '2026-12-01T08:00:00Z', email_verified: true, two_step: false,
};
const message = (over: Partial<Message> = {}, reading: Partial<Message['reading']> = {}): Message => ({
  id: 'm1', body: 'You paid TZS 8,000 to MAMA NEEMA <b>now</b>', created_at: '2026-12-27T10:05:00Z', kind: 'new', account_id: 'mpesa', to_account_id: '', category_id: 'food',
  transaction: null, other: null, ready: true,
  reading: { provider: 'mpesa', direction: 'out', amount: 800_000, fee: 10_000, levy: 5_000, balance: 4_190_000, reference: 'QX12', occurred_at: '2026-12-27T13:05:00+03:00', has_time: true, other_party: 'MAMA NEEMA', ...reading },
  ...over,
});
const transaction = (over: Partial<Transaction> = {}): Transaction => ({
  id: 't1', type: 'expense', occurred_at: '2026-12-27T08:00:00+03:00', amount: 800_000, fee: 0, change: -800_000, account: { id: 'mpesa', name: 'M-Pesa' }, to_account: null,
  category: { id: 'food', name: 'Food' }, payee: 'Mama Neema', note: '', reference: '', to_reference: '', source: 'manual', reverses_id: null, voided_at: null, created_at: '2026-12-27T08:00:00Z', ...over,
});
const accounts = [account({ id: 'mpesa', name: 'M-Pesa' }), account({ id: 'crdb', name: 'CRDB' })];

function open(list: Message[], extra: Parameters<typeof serve>[0] = {}) {
  let rows = list;
  const server = serve({
    'GET /me': () => ({ data: me }), 'GET /accounts': () => ({ data: accounts }), 'GET /categories': () => ({ data: [category({ id: 'food', name: 'Food' })] }),
    'GET /distribution-rules': () => ({ data: { salary: [], income: [] } }), 'GET /capture/messages': () => ({ data: rows }),
    'GET /transactions': () => ({ data: [], total: 0, page: 1, limit: 50, days: [] }),
    'POST /transactions': () => { rows = []; return { data: transaction() }; },
    'POST /capture/messages/m1/link': () => { rows = []; return { data: transaction() }; },
    'POST /capture/messages/m1/ignore': () => { rows = []; return undefined; }, ...extra,
  });
  const frame = <EntryProvider propose={() => []}><Outlet /></EntryProvider>;
  const router = createMemoryRouter([{ element: <RequireSession />, children: [{ element: frame, children: [{ path: '/', element: <CapturePage /> }] }] }]);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return server;
}

test('pasted text is sent once and the box is emptied', async () => {
  const { sent } = open([], { 'POST /capture/sms': () => ({ data: { added: 1, known: 0, recorded: 0, refused: 1, too_long: 0 } }) });
  const box = await screen.findByRole('textbox');
  await userEvent.click(box);
  await userEvent.paste('You paid TZS 8,000');
  await userEvent.click(screen.getByRole('button', { name: 'Read messages' }));
  await waitFor(() => expect(box).toHaveValue(''));
  expect(sent('POST /capture/sms')).toEqual([{ text: 'You paid TZS 8,000' }]);
});

test('saves every ready message with one button', async () => {
  const { sent } = open([message(), message({ id: 'm2', ready: false, kind: 'unclear' })]);
  await userEvent.click(await screen.findByRole('button', { name: 'Save 1 ready' }));
  await waitFor(() => expect(sent('POST /transactions')).toHaveLength(1));
  expect(sent('POST /transactions')[0]).toMatchObject({
    type: 'expense', amount: 800_000, fee: 15_000, account_id: 'mpesa', category_id: 'food', occurred_at: '2026-12-27T13:05:00+03:00', reference: 'QX12', message_ids: ['m1'], source: 'sms',
  });
});

test('shows the text of a message as plain text', async () => {
  open([message()]);
  expect(await screen.findByText('You paid TZS 8,000 to MAMA NEEMA <b>now</b>')).toBeVisible();
});

test('asks when an entry looks the same', async () => {
  const { sent } = open([message({ kind: 'same', ready: false, transaction: transaction({ id: 't9' }) })]);
  const row = (await screen.findByText('Is this the same?')).closest('li') as HTMLElement;
  await userEvent.click(within(row).getByRole('button', { name: 'Same entry' }));
  await waitFor(() => expect(sent('POST /capture/messages/m1/link')).toEqual([{ transaction_id: 't9' }]));
});

test('an ignored message leaves the list', async () => {
  open([message({ kind: 'unclear', ready: false })]);
  await userEvent.click(await screen.findByRole('button', { name: 'Ignore this message' }));
  await waitFor(() => expect(screen.queryByText('Not clear')).not.toBeInTheDocument());
});

test('two messages become one transfer', () => {
  const pair = message({ account_id: 'crdb', to_account_id: 'mpesa', other: message({ id: 'm2' }, { reference: 'MP7' }) });
  expect(draftOf(pair)).toMatchObject({ type: 'transfer', account: 'crdb', toAccount: 'mpesa', toReference: 'MP7', messageIds: ['m1', 'm2'], payee: '' });
  const half = message({ kind: 'transfer', account_id: 'crdb', to_account_id: 'mpesa' }, { direction: 'in', reference: 'MP7' });
  expect(mergeOf(half)).toEqual({ type: 'transfer', account: 'crdb', toAccount: 'mpesa', category: undefined, payee: '', toReference: 'MP7', messageIds: ['m1'] });
});

test('says what became of the pasted text', () => {
  expect(pasteSummary({ added: 2, known: 1, recorded: 0, refused: 1, too_long: 0 })).toEqual({
    title: '2 messages to check', description: '1 was pasted before. 1 may hold a code or PIN, so it was not kept.',
  });
  expect(pasteSummary({ added: 0, known: 0, recorded: 0, refused: 0, too_long: 0 })).toEqual({ title: 'Nothing new', description: undefined });
});

test('asks when only the provider names the other account', async () => {
  const half = message({ account_id: 'crdb', to_account_id: 'mpesa', category_id: '', ready: false }, { direction: 'in', reference: 'MP7' });
  open([half]);
  expect(await screen.findByText('Your own account?')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Yes, transfer' })).toBeVisible();
  expect(draftOf(half)).toMatchObject({ type: 'transfer', account: 'crdb', toAccount: 'mpesa', reference: '', toReference: 'MP7' });
  expect(aloneDraft(half)).toMatchObject({ type: 'income', account: 'mpesa', toAccount: undefined, reference: 'MP7' });
});
