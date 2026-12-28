import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import type { Me } from '@/features/identity/api';
import { RequireSession } from '@/features/identity/RequireSession';
import { account } from '@/features/ledger/fixtures';
import { ApiError, apiFile } from '@/lib/api';
import * as files from '@/lib/csv';
import { refuse, serve } from '@/test/server';
import type { Report } from './api';
import { hand, lineOf, periodOf } from './statements';
import { StatementsPage } from './StatementsPage';

const me: Me = {
  id: 'u1', name: 'Asha Juma', email: 'asha@example.com', currency: 'TZS', time_zone: 'Africa/Dar_es_Salaam',
  daily_limit: 0, emergency_minimum: 0, setup_completed_at: '2026-12-01T08:00:00Z', created_at: '2026-12-01T08:00:00Z', email_verified: true, two_step: false,
};
const report: Report = {
  type: 'account', title: 'CRDB', currency: 'TZS', from: '2026-12-01', to: '2026-12-28',
  summary: [{ label: 'Opening balance', amount: 100_000_000 }, { label: 'Closing balance', amount: 98_800_000 }],
  columns: [
    { key: 'date', label: 'Date and time', kind: 'moment' }, { key: 'category', label: 'Category', kind: 'text' }, { key: 'purpose', label: 'Purpose', kind: 'text' },
    { key: 'in', label: 'In', kind: 'money' }, { key: 'out', label: 'Out', kind: 'money' }, { key: 'balance', label: 'Balance', kind: 'money' },
  ],
  rows: [['2026-12-28T10:00:00+03:00', 'Food', 'Mama Neema', null, 1_200_000, 98_800_000]],
  totals: ['Total', null, null, 0, 1_200_000, 98_800_000], row_count: 1,
};

function open(path = '/statements', extra: Parameters<typeof serve>[0] = {}) {
  const server = serve({
    'GET /me': () => ({ data: me }), 'GET /accounts': () => ({ data: [account({ id: 'crdb', name: 'CRDB' })] }), 'GET /goals': () => ({ data: [] }),
    'GET /investments': () => ({ data: [] }), 'GET /debts': () => ({ data: [] }), 'GET /statements/account': () => ({ data: report }), ...extra,
  });
  const router = createMemoryRouter([{ element: <RequireSession />, children: [{ path: '/statements', element: <StatementsPage /> }] }], { initialEntries: [path] });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...server, router };
}

test('shows the first account for this month, with its totals', async () => {
  const { calls } = open('/statements?period=custom&from=2026-12-01&to=2026-12-28');
  expect(await screen.findByText('Mama Neema')).toBeVisible();
  expect(screen.getAllByText('12,000')[0]).toBeVisible();
  expect(screen.getAllByText('988,000').length).toBeGreaterThan(1);
  const asked = calls.find(({ key }) => key === 'GET /statements/account')?.url.searchParams;
  expect(Object.fromEntries(asked ?? [])).toEqual({ id: 'crdb', from: '2026-12-01', to: '2026-12-28' });
});

test('changes the statement in the address', async () => {
  const { router } = open('/statements', { 'GET /statements/fees': () => ({ data: { ...report, type: 'fees', rows: [], row_count: 0 } }) });
  await screen.findByText('Mama Neema');
  await userEvent.click(screen.getByRole('combobox', { name: 'Statement' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Fees' }));
  expect(await screen.findByText('Nothing in this period')).toBeVisible();
  expect(router.state.location.search).toBe('?type=fees');
});

test('exports the statement that is on screen', async () => {
  const save = vi.spyOn(files, 'save').mockImplementation(() => undefined);
  const { calls } = open('/statements', {
    'GET /statements/account/export': () => new Response('%PDF', { headers: { 'Content-Disposition': 'attachment; filename="CRDB 2026-12.pdf"' } }),
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Export' }));
  await userEvent.click(await screen.findByRole('menuitem', { name: 'PDF' }));
  await waitFor(() => expect(save).toHaveBeenCalledWith(expect.any(File), 'CRDB 2026-12.pdf'));
  expect(calls.at(-1)?.url.searchParams.get('format')).toBe('pdf');
  save.mockRestore();
});

test('a phone chooses a format in a sheet and sees the file being made', async () => {
  const save = vi.spyOn(files, 'save').mockImplementation(() => undefined);
  const media = window.matchMedia;
  window.matchMedia = vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as MediaQueryList);
  open('/statements', { 'GET /statements/account/export': () => new Response('x', { headers: { 'Content-Disposition': 'attachment; filename="CRDB.xlsx"' } }) });
  await userEvent.click(await screen.findByRole('button', { name: 'Export' }));
  await userEvent.click(await screen.findByRole('button', { name: /Excel/ }));
  expect(await screen.findByText('Making your Excel')).toBeVisible();
  expect(await screen.findByText('Your Excel is ready')).toBeVisible();
  expect(save).toHaveBeenCalledWith(expect.any(File), 'CRDB.xlsx');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  window.matchMedia = media;
  save.mockRestore();
});

test('a refused file says why', async () => {
  serve({ 'GET /statements/all/export': () => refuse(429, 'Too many attempts.') });
  await expect(apiFile('/statements/all/export')).rejects.toThrow(ApiError);
});

test('a phone shares the file, and saves it when sharing fails', async () => {
  const save = vi.spyOn(files, 'save').mockImplementation(() => undefined);
  const share = vi.fn(() => Promise.resolve());
  vi.stubGlobal('navigator', { canShare: () => true, share });
  const file = new File(['x'], 'a.pdf');
  await hand(file, true);
  expect(share).toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
  share.mockRejectedValueOnce(new DOMException('', 'AbortError'));
  await hand(file, true);
  expect(save).not.toHaveBeenCalled();
  share.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'));
  await hand(file, true);
  expect(save).toHaveBeenCalledTimes(1);
  vi.unstubAllGlobals();
  save.mockRestore();
});

test('periods end today or at the end of last month', () => {
  expect(periodOf('this-month', '2026-12-28')).toEqual({ from: '2026-12-01', to: '2026-12-28' });
  expect(periodOf('last-month', '2026-01-05')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
  expect(periodOf('this-year', '2026-12-28')).toEqual({ from: '2026-01-01', to: '2026-12-28' });
});

test('a phone line has the name, the signed amount and the balance', () => {
  expect(lineOf(report, report.rows[0] ?? [])).toEqual({ title: 'Mama Neema', detail: 'Food', moment: '2026-12-28T10:00:00+03:00', amount: -1_200_000, balance: 98_800_000 });
});
