import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom';
import { ConnectionBar, SystemPage } from '@/components/system/SystemPage';
import type { AdminApi, Role } from './api';
import { readEmails } from './MembersPage';
import { RolesPage } from './RolesPage';

function show(element: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: '*', element }]);
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('RolesPage', () => {
  const sales: Role = { id: 'sales', name: 'Sales', members: 1, system: false, grants: {} };
  const api = (saveRole = vi.fn()) =>
    ({
      resources: () => Promise.resolve([{ id: 'orders', label: 'Orders', module: 'Sales', actions: ['view', 'edit', 'delete'] }]),
      roles: () => Promise.resolve([sales]),
      saveRole,
    }) as unknown as AdminApi;

  it('turns viewing on with any other permission, and all off with viewing', async () => {
    show(<RolesPage api={api()} />);
    const box = (name: RegExp) => screen.getByRole('checkbox', { name });
    await screen.findAllByRole('checkbox');
    await userEvent.click(box(/edit/i));
    expect(box(/view/i)).toBeChecked();
    await userEvent.click(box(/view/i));
    expect(box(/edit/i)).not.toBeChecked();
  });
});

describe('readEmails', () => {
  it('splits a pasted list, removes repeats and names what is wrong', () => {
    const { good, bad } = readEmails('a@example.com, B@example.com\na@example.com; nobody');
    expect(good.map((email) => email.toLowerCase())).toEqual(['a@example.com', 'b@example.com']);
    expect(bad).toEqual(['nobody']);
  });
});

describe('system pages', () => {
  it('lets a person ask for access', async () => {
    const ask = vi.fn().mockResolvedValue(undefined);
    render(<SystemPage kind="no-access" onAskAccess={ask} />, { wrapper: MemoryRouter });
    await userEvent.click(screen.getByRole('button', { name: 'Ask for access' }));
    expect(ask).toHaveBeenCalledOnce();
  });

  it('opens again by itself when the connection returns', () => {
    const retry = vi.fn();
    render(<SystemPage kind="offline" onRetry={retry} />, { wrapper: MemoryRouter });
    expect(retry).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('online'));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('says when the connection is lost and when it returns', () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    render(<ConnectionBar />);
    expect(screen.getByRole('status').textContent).toBe('');
    online.mockReturnValue(false);
    act(() => void window.dispatchEvent(new Event('offline')));
    expect(screen.getByRole('status')).toHaveTextContent('No connection');
    online.mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event('online')));
    expect(screen.getByRole('status')).toHaveTextContent('Connected again');
    online.mockRestore();
  });
});
