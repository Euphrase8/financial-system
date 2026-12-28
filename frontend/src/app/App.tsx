import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useState } from 'react';
import { createBrowserRouter, RouterProvider, useNavigate } from 'react-router-dom';
import { ThemeMenu } from '@/components/shared/ThemeMenu';
import { ConnectionBar, SystemPage } from '@/components/system/SystemPage';
import { UpdateBar } from '@/components/system/UpdateBar';
import { Toaster } from '@/components/ui/toast';
import { authApi, authOptions } from '@/features/auth/api';
import { RequireSession } from '@/features/identity/RequireSession';
import { SettingsPage } from '@/features/identity/SettingsPage';
import { LegalLinks, LegalPage } from '@/features/legal/LegalPage';
import { InstallGate } from '@/features/install/InstallGate';
import { CapturePage } from '@/features/capture/CapturePage';
import { Files } from '@/features/capture/Files';
import { ImportPage } from '@/features/capture/ImportPage';
import { ReceiptPage } from '@/features/capture/ReceiptPage';
import { HomePage } from '@/features/dashboard/HomePage';
import { StatementsPage } from '@/features/statements/StatementsPage';
import { BuyPage } from '@/features/forecast/BuyPage';
import { BuyLink } from '@/features/forecast/BuyLink';
import { LastMonth } from '@/features/forecast/LastMonth';
import { AccountPage } from '@/features/ledger/AccountPage';
import { AccountsPage } from '@/features/ledger/AccountsPage';
import { ActivityPage } from '@/features/ledger/ActivityPage';
import { SetupPage } from '@/features/ledger/SetupPage';
import { PlanPage } from '@/features/planning/PlanPage';
import { AccountSplit } from '@/features/wealth/AccountSplit';
import { DebtPage } from '@/features/wealth/DebtPage';
import { GoalPage } from '@/features/wealth/GoalPage';
import { InvestmentPage } from '@/features/wealth/InvestmentPage';
import { WealthPage } from '@/features/wealth/WealthPage';
import { ApiError } from '@/lib/api';
import { forgetKept } from '@/lib/device';
import { unlock } from '@/lib/lock';
import { SignedIn } from './SignedIn';
import { brand } from './product';
import { withSlides } from './slide';

const AuthRoutes = lazy(() =>
  import('@/features/auth/AuthRoutes').then((module) => ({ default: module.AuthRoutes })),
);

function AuthPage() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const enter = () => {
    // Nothing of the person before may remain on a shared device.
    client.clear();
    void forgetKept();
    unlock();
    void navigate('/', { replace: true });
  };
  const recovery = useQuery({ queryKey: ['auth-options'], queryFn: authOptions, staleTime: Infinity }).data?.recovery ?? false;
  const methods = recovery ? authApi : { ...authApi, requestReset: undefined };
  return (
    <Suspense>
      <AuthRoutes api={methods} footer={<LegalLinks />} brand={brand} layout="month" tools={<ThemeMenu onDark />} onSignedIn={enter} />
    </Suspense>
  );
}

/** Each module adds its own routes here when it is finished. */
const router = withSlides(createBrowserRouter([
  {
    errorElement: <SystemPage kind="error" onRetry={() => window.location.reload()} />,
    children: [
      {
        element: <RequireSession />,
        children: [
          { path: '/setup', element: <SetupPage /> },
          {
            element: <SignedIn />,
            children: [
              { path: '/', element: <HomePage /> },
              { path: '/accounts', element: <AccountsPage /> },
              { path: '/accounts/:id', element: <AccountPage split={(account) => <AccountSplit account={account} />} /> },
              { path: '/activity', element: <ActivityPage /> },
              { path: '/plan', element: <PlanPage tools={<BuyLink />} aside={<LastMonth />} /> },
              { path: '/plan/buy', element: <BuyPage /> },
              { path: '/wealth', element: <WealthPage /> },
              { path: '/wealth/goals/:id', element: <GoalPage /> },
              { path: '/wealth/investments/:id', element: <InvestmentPage files={(id) => <Files investment={id} />} /> },
              { path: '/wealth/debts/:id', element: <DebtPage /> },
              { path: '/capture', element: <CapturePage /> },
              { path: '/receipt', element: <ReceiptPage /> },
              { path: '/accounts/:id/import', element: <ImportPage /> },
              { path: '/statements', element: <StatementsPage /> },
              { path: '/settings', element: <SettingsPage /> },
            ],
          },
        ],
      },
      { path: '/auth/*', element: <AuthPage /> },
      { path: '/privacy', element: <LegalPage paper="privacy" /> },
      { path: '/terms', element: <LegalPage paper="terms" /> },
      { path: '*', element: <SystemPage kind="not-found" /> },
    ],
  },
]));

function shouldRetry(failures: number, error: Error): boolean {
  const permanent = error instanceof ApiError && error.status >= 400 && error.status < 500;
  return !permanent && navigator.onLine && failures < 2;
}

export function App() {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: {
          // Always asked, so that a lost connection gives the kept answer instead of waiting.
          queries: { retry: shouldRetry, staleTime: 30_000, networkMode: 'always', refetchOnReconnect: true },
          mutations: { networkMode: 'always' },
        } }),
  );
  return (
    <QueryClientProvider client={client}>
      <ConnectionBar />
      <UpdateBar />
      <InstallGate>
        <RouterProvider router={router} />
      </InstallGate>
      <Toaster />
    </QueryClientProvider>
  );
}
