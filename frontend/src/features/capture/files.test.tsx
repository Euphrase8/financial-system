import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import type { Me } from '@/features/identity/api';
import { RequireSession } from '@/features/identity/RequireSession';
import type { Transaction } from '@/features/ledger/api';
import { EntryProvider } from '@/features/ledger/EntryProvider';
import { account, category } from '@/features/ledger/fixtures';
import { serve } from '@/test/server';
import { captureApi, type ImportAnswer, type ImportRow } from './api';
import { firstChoice, optionsFor, rowBody } from './import-rows';
import { ImportPage } from './ImportPage';
import { readReceipt } from './receipt';

const me: Me = {
  id: 'u1', name: 'Asha Juma', email: 'asha@example.com', currency: 'TZS', time_zone: 'Africa/Dar_es_Salaam',
  daily_limit: 0, emergency_minimum: 0, setup_completed_at: '2026-12-01T08:00:00Z', created_at: '2026-12-01T08:00:00Z', email_verified: true, two_step: false,
};
const accounts = [account({ id: 'crdb', name: 'CRDB' }), account({ id: 'mpesa', name: 'M-Pesa' })];
const categories = [category({ id: 'other', name: 'Other' }), category({ id: 'food', name: 'Food' }), category({ id: 'income', name: 'Other income', direction: 'in' })];
const existing: Transaction = {
  id: 't1', type: 'income', occurred_at: '2026-12-22T09:00:00+03:00', amount: 2_000_000, fee: 0, change: 2_000_000, account: { id: 'mpesa', name: 'M-Pesa' }, to_account: null,
  category: null, payee: 'CRDB', note: 'mine', reference: 'MP1', to_reference: '', source: 'manual', reverses_id: null, voided_at: null, created_at: '2026-12-22T09:00:00Z',
};
const row = (over: Partial<ImportRow>): ImportRow => ({
  line: 2, occurred_at: '2026-12-22T12:00:00+03:00', details: 'Shoppers', reference: 'R1', amount: -1_000_000, kind: 'new', category_id: '', transaction: null, ...over,
});
const columns = { header: 0, date: 0, details: 1, reference: 2, debit: 3, credit: 4, amount: -1, balance: 5 };
const answer = (over: Partial<ImportAnswer> = {}): ImportAnswer => ({
  columns, clear: true, headings: ['Date', 'Details', 'Reference', 'Debit', 'Credit', 'Balance'], sample: [], errors: [], closing: { balance: 97_000_000, at: '2026-12-22T23:59:59+03:00' },
  rows: [row({}), row({ line: 3, kind: 'recorded', transaction: existing }), row({ line: 4, kind: 'transfer', amount: -2_000_000, reference: 'R3', details: 'To phone', transaction: existing })],
  ...over,
});

function open() {
  const server = serve({
    'GET /me': () => ({ data: me }), 'GET /accounts': () => ({ data: accounts }), 'GET /categories': () => ({ data: categories }),
    'POST /capture/import/save': () => ({ data: { saved: 2, difference: 0 } }),
  });
  const frame = <EntryProvider><Outlet /></EntryProvider>;
  const router = createMemoryRouter(
    [{ element: <RequireSession />, children: [{ element: frame, children: [{ path: '/accounts/:id/import', element: <ImportPage /> }, { path: '/accounts/:id', element: <p>Account page</p> }] }] }],
    { initialEntries: ['/accounts/crdb/import'] },
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return server;
}

const choose = async () => userEvent.upload(await screen.findByLabelText(/Choose or drop a statement/), new File(['x'], 'december.csv', { type: 'text/csv' }));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

test('imports the chosen rows together, and turns a half into one transfer', async () => {
  vi.spyOn(captureApi, 'preview').mockResolvedValue(answer());
  const { sent } = open();
  await choose();
  expect(await screen.findByText('Already recorded')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Import 1 entry' })).toBeEnabled();
  await userEvent.click(screen.getByRole('combobox', { name: /What to do with row 4/ }));
  await userEvent.click(await screen.findByRole('option', { name: 'One transfer with M-Pesa' }));
  await userEvent.click(screen.getByRole('button', { name: 'Import 2 entries' }));
  await screen.findByText('Account page');
  const [body] = sent('POST /capture/import/save') as [{ rows: object[] }];
  expect(body).toMatchObject({ account_id: 'crdb', closing: { balance: 97_000_000 } });
  expect(body.rows).toEqual([
    expect.objectContaining({ line: 2, type: 'expense', amount: 1_000_000, category_id: 'other', payee: 'Shoppers', source: 'import' }),
    expect.objectContaining({ line: 4, type: 'transfer', corrects: 't1', account_id: 'crdb', to_account_id: 'mpesa', reference: 'R3', to_reference: 'MP1', note: 'mine' }),
  ]);
});

test('a broken row stops the import and names its line', async () => {
  vi.spyOn(captureApi, 'preview').mockResolvedValue(answer({ errors: [{ line: 7, message: 'The date cannot be read' }] }));
  open();
  await choose();
  const broken = await screen.findByRole('region', { name: 'Rows that cannot be read' });
  expect(within(broken).getByText('Row 7')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Import 1 entry' })).toBeDisabled();
});

test('asks for unknown columns, and remembers them for the account', async () => {
  const unclear = answer({ clear: false, rows: [], closing: null, headings: ['Siku', 'Habari', 'Pesa'], columns: { header: 0, date: 0, details: 1, reference: -1, debit: -1, credit: -1, amount: -1, balance: -1 } });
  const known = answer({ headings: unclear.headings, columns: { ...unclear.columns, amount: 2 } });
  const preview = vi.spyOn(captureApi, 'preview').mockImplementation(async (_file, _account, chosen) => (chosen?.amount === 2 ? known : unclear));
  open();
  await choose();
  const read = await screen.findByRole('button', { name: 'Read rows' });
  expect(read).toBeDisabled();
  await userEvent.click(screen.getByRole('combobox', { name: /Column for Amount with sign/ }));
  await userEvent.click(await screen.findByRole('option', { name: 'Pesa' }));
  await userEvent.click(read);
  await screen.findAllByText('Shoppers');
  await userEvent.click(screen.getByRole('button', { name: 'Change file' }));
  preview.mockClear();
  await choose();
  await screen.findAllByText('Shoppers');
  expect(preview).toHaveBeenCalledTimes(1);
});

test('a row can be a transfer from another account', () => {
  const arrived = row({ amount: 500_000, details: 'From phone' });
  expect(firstChoice(arrived, categories)).toBe('category:income');
  expect(firstChoice(row({ kind: 'same', transaction: existing }), categories)).toBe('leave');
  expect(optionsFor(arrived, 'crdb', accounts, categories).map(({ value }) => value)).toEqual(['leave', 'category:income', 'account:mpesa']);
  expect(rowBody(arrived, 'account:mpesa', 'crdb', 'c1')).toMatchObject({ type: 'transfer', account_id: 'mpesa', to_account_id: 'crdb', amount: 500_000, to_reference: 'R1', reference: '' });
  const out = { ...existing, type: 'expense' as const, fee: 50_000, reference: 'OUT' };
  expect(rowBody(row({ amount: 2_000_000, kind: 'transfer', transaction: out }), 'merge', 'crdb', 'c1')).toMatchObject({
    account_id: 'mpesa', to_account_id: 'crdb', fee: 50_000, reference: 'OUT', to_reference: 'R1', occurred_at: out.occurred_at,
  });
});

const lines = (...texts: string[]) => texts.map((text) => ({ text, confidence: 90 }));

test('reads shop, date and total of a receipt', () => {
  expect(
    readReceipt(lines('*** START OF LEGAL RECEIPT ***', 'MLIMANI SUPERMARKET', 'P.O. BOX 123 DAR', 'TIN: 100-200-300', 'DATE 27/12/2026 TIME 14:05', 'BREAD 2 x 1,500 3,000', 'SUBTOTAL 10,000.00', 'TOTAL EXCL OF TAX 8,474.58', 'TOTAL TAX 1,525.42', 'TOTAL INCL OF TAX 10,000.00', 'CASH 20,000.00', 'CHANGE 10,000.00'), '2026-12-28'),
  ).toEqual({ shop: 'MLIMANI SUPERMARKET', day: '2026-12-27', total: 1_000_000 });
  expect(readReceipt(lines('DUKA LA MAMA', '2026-12-28', 'JUMLA 4 500'), '2026-12-28')).toEqual({ shop: 'DUKA LA MAMA', day: '2026-12-28', total: 450_000 });
});

test('leaves empty what is not sure', () => {
  expect(readReceipt(lines('TOTAL 5,000', 'TOTAL 6,000', '27/12/2026', '26/12/2026'), '2026-12-28')).toEqual({ shop: undefined, day: undefined, total: undefined });
  expect(readReceipt([{ text: 'TOTAL 5,000', confidence: 30 }], '2026-12-28').total).toBeUndefined();
  expect(readReceipt(lines('31/02/2026', '01/01/2027'), '2026-12-28').day).toBeUndefined();
  expect(readReceipt([], '2026-12-28')).toEqual({ shop: undefined, day: undefined, total: undefined });
});
