import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { Toaster } from '@/components/ui/toast';
import { refuse, serve } from '@/test/server';
import type { Me } from './api';
import { RequireSession } from './RequireSession';
import { SettingsPage } from './SettingsPage';

const me: Me = {
  id: 'u1',
  name: 'Asha',
  email: 'asha@example.com',
  currency: 'TZS',
  time_zone: 'Africa/Dar_es_Salaam',
  daily_limit: 1_500_000,
  emergency_minimum: 0,
  setup_completed_at: null,
  created_at: '2026-12-28T08:00:00Z',
};

function open() {
  const router = createMemoryRouter(
    [
      { element: <RequireSession />, children: [{ path: '/', element: <SettingsPage /> }] },
      { path: '/auth/sign-in', element: 'Sign in here' },
    ],
    { initialEntries: ['/'] },
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(() => vi.unstubAllGlobals());

test('a visitor without a session is sent to sign-in', async () => {
  serve({ 'GET /me': () => refuse(401, 'Sign in to continue') });
  open();
  expect(screen.getByText('Opening your account')).toBeInTheDocument();
  expect(await screen.findByText('Sign in here')).toBeInTheDocument();
});

test('a failure offers another try instead of sign-in', async () => {
  let broken = true;
  serve({ 'GET /me': () => (broken ? refuse(500, 'Something failed on our side.') : { data: me }) });
  open();
  expect(await screen.findByRole('alert')).toHaveTextContent('Something failed on our side.');
  broken = false;
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
});

test('saves the daily limit in whole minor units', async () => {
  const server = serve({
    'GET /me': () => ({ data: me }),
    'PATCH /me': (body) => ({ data: { ...me, ...(body as object) } }),
  });
  open();
  const limit = await screen.findByLabelText('Daily limit');
  expect(limit).toHaveValue('15,000');
  await userEvent.clear(limit);
  await userEvent.type(limit, '20000');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(server.sent('PATCH /me')).toEqual([{ name: 'Asha', daily_limit: 2_000_000, emergency_minimum: 0 }]));
  expect(await screen.findByRole('button', { name: 'Saved' })).toBeInTheDocument();
});

test('puts a wrong current password beside its field', async () => {
  serve({ 'GET /me': () => ({ data: me }), 'POST /me/password': () => refuse(422, 'Check', { current: 'This password is not right' }) });
  open();
  await userEvent.type(await screen.findByLabelText('Current password'), 'wrong');
  await userEvent.type(screen.getByLabelText('New password'), 'long enough password');
  await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
  await waitFor(() => expect(screen.getByLabelText('Current password')).toHaveAccessibleDescription('This password is not right'));
});

test('signing out forgets what was loaded', async () => {
  serve({ 'GET /me': () => ({ data: me }), 'POST /auth/sign-out': () => undefined });
  const client = open();
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
  expect(await screen.findByText('Sign in here')).toBeInTheDocument();
  await waitFor(() => expect(client.getQueryCache().getAll()).toHaveLength(0));
});

test('deleting the account needs the right password and says why it failed', async () => {
  let right = false;
  serve({
    'GET /me': () => ({ data: me }),
    'DELETE /me': () => (right ? undefined : refuse(422, 'Check', { password: 'This password is not right' })),
  });
  open();
  await userEvent.click(await screen.findByRole('button', { name: 'Delete account' }));
  const dialog = screen.getByRole('alertdialog');
  await userEvent.type(within(dialog).getByLabelText('Your password'), 'x');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete everything' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('This password is not right');
  right = true;
  await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Delete everything' })).toHaveAttribute('data-state', 'idle'));
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete everything' }));
  expect(await screen.findByText('Sign in here')).toBeInTheDocument();
});
