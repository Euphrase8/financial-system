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
  created_at: '2026-12-28T08:00:00Z', email_verified: true, two_step: false,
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

const lists = { 'GET /me/devices': () => ({ data: [] }), 'GET /me/passkeys': () => ({ data: [] }) };

beforeEach(() => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(() => vi.unstubAllGlobals());

test('a visitor without a session is sent to sign-in', async () => {
  serve({ ...lists, 'GET /me': () => refuse(401, 'Sign in to continue') });
  open();
  expect(screen.getByText('Opening your account')).toBeInTheDocument();
  expect(await screen.findByText('Sign in here')).toBeInTheDocument();
});

test('a failure offers another try instead of sign-in', async () => {
  let broken = true;
  serve({ ...lists, 'GET /me': () => (broken ? refuse(500, 'Something failed on our side.') : { data: me }) });
  open();
  expect(await screen.findByRole('alert')).toHaveTextContent('Something failed on our side.');
  broken = false;
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
});

test('saves the daily limit in whole minor units', async () => {
  const server = serve({
    ...lists,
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
  serve({ ...lists, 'GET /me': () => ({ data: me }), 'POST /me/password': () => refuse(422, 'Check', { current: 'This password is not right' }) });
  open();
  await userEvent.type(await screen.findByLabelText('Current password'), 'wrong');
  await userEvent.type(screen.getByLabelText('New password'), 'long enough password');
  await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
  await waitFor(() => expect(screen.getByLabelText('Current password')).toHaveAccessibleDescription('This password is not right'));
});

test('signing out forgets what was loaded', async () => {
  serve({ ...lists, 'GET /me': () => ({ data: me }), 'POST /auth/sign-out': () => undefined });
  const client = open();
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
  expect(await screen.findByText('Sign in here')).toBeInTheDocument();
  await waitFor(() => expect(client.getQueryCache().getAll()).toHaveLength(0));
});

test('deleting the account needs the right password and says why it failed', async () => {
  let right = false;
  serve({
    ...lists,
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

test('turns on two-step sign-in and shows the recovery codes once', async () => {
  let on = false;
  const server = serve({
    ...lists,
    'GET /me': () => ({ data: { ...me, two_step: on } }),
    'POST /me/two-step': () => ({ data: { secret: 'JBSWY3DPEHPK3PXP', link: 'otpauth://totp/App:asha?secret=JBSWY3DPEHPK3PXP' } }),
    'POST /me/two-step/confirm': () => {
      on = true;
      return { data: { recovery_codes: ['aaaa-bbbb-cccc', 'dddd-eeee-ffff'] } };
    },
  });
  open();
  await userEvent.click(await screen.findByRole('button', { name: 'Turn on' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.type(within(dialog).getByLabelText('Your password'), 'my password{Enter}');
  expect(await within(dialog).findByRole('img', { name: /Code to scan/ })).toBeInTheDocument();
  await userEvent.type(within(dialog).getByLabelText('Verification code'), '123456');
  expect(await within(dialog).findByText('dddd-eeee-ffff')).toBeInTheDocument();
  expect(server.sent('POST /me/two-step/confirm')).toEqual([{ code: '123456' }]);
  await userEvent.click(within(dialog).getByRole('button', { name: 'I have kept them' }));
  expect(await screen.findByRole('button', { name: 'Turn off' })).toBeInTheDocument();
});

test('signs out another device, never this one', async () => {
  let list = [
    { id: 'd1', name: 'Edge on Windows', current: true, signed_in_at: me.created_at, last_seen_at: me.created_at },
    { id: 'd2', name: 'Chrome on Android', current: false, signed_in_at: me.created_at, last_seen_at: me.created_at },
  ];
  serve({
    ...lists,
    'GET /me': () => ({ data: me }),
    'GET /me/devices': () => ({ data: list }),
    'DELETE /me/devices/d2': () => void (list = list.slice(0, 1)),
  });
  open();
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out Chrome on Android' }));
  expect(screen.queryByRole('button', { name: 'Sign out Edge on Windows' })).not.toBeInTheDocument();
  await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Sign out' }));
  await waitFor(() => expect(screen.queryByText('Chrome on Android')).not.toBeInTheDocument());
});
