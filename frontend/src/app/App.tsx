import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useState } from 'react';
import { createBrowserRouter, Navigate, RouterProvider, useNavigate } from 'react-router-dom';
import { ConnectionBar, SystemPage } from '@/components/system/SystemPage';
import { Toaster } from '@/components/ui/toast';
import { authApi } from '@/features/auth/api';
import { RequireSession } from '@/features/identity/RequireSession';
import { SettingsPage } from '@/features/identity/SettingsPage';
import { InstallGate } from '@/features/install/InstallGate';
import { ApiError } from '@/lib/api';
import { SignedIn } from './SignedIn';
import { brand } from './product';

const AuthRoutes = lazy(() =>
  import('@/features/auth/AuthRoutes').then((module) => ({ default: module.AuthRoutes })),
);

function AuthPage() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const enter = () => {
    // Nothing of the person before may remain on a shared device.
    client.clear();
    void navigate('/', { replace: true });
  };
  return (
    <Suspense>
      <AuthRoutes api={authApi} brand={brand} layout="immersive" onSignedIn={enter} />
    </Suspense>
  );
}

/** Each module adds its own routes here when it is finished. */
const router = createBrowserRouter([
  {
    errorElement: <SystemPage kind="error" onRetry={() => window.location.reload()} />,
    children: [
      {
        element: <RequireSession />,
        children: [
          {
            element: <SignedIn />,
            children: [
              { path: '/', element: <Navigate to="/settings" replace /> },
              { path: '/settings', element: <SettingsPage /> },
            ],
          },
        ],
      },
      { path: '/auth/*', element: <AuthPage /> },
      { path: '*', element: <SystemPage kind="not-found" /> },
    ],
  },
]);

function shouldRetry(failures: number, error: Error): boolean {
  const permanent = error instanceof ApiError && error.status >= 400 && error.status < 500;
  return !permanent && failures < 2;
}

export function App() {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: shouldRetry, staleTime: 30_000 } } }),
  );
  return (
    <QueryClientProvider client={client}>
      <ConnectionBar />
      <InstallGate>
        <RouterProvider router={router} />
      </InstallGate>
      <Toaster />
    </QueryClientProvider>
  );
}
