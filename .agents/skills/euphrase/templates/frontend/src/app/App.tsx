import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, useState } from 'react';
import { createBrowserRouter, Navigate, RouterProvider, useNavigate } from 'react-router-dom';
import { SettingsLayout } from '@/components/shared/SettingsLayout';
import { ConnectionBar, SystemPage } from '@/components/system/SystemPage';
import { Toaster } from '@/components/ui/toast';
import { adminApi } from '@/features/admin/api';
import { authApi } from '@/features/auth/api';
import type { AuthBrand } from '@/features/auth/AuthShell';
import { ApiError } from '@/lib/api';
import { createFormatters } from '@/lib/format';

const CustomersPage = lazy(() =>
  import('@/features/customers/CustomersPage').then((module) => ({ default: module.CustomersPage })),
);

const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((module) => ({ default: module.DashboardPage })),
);

const AuthRoutes = lazy(() =>
  import('@/features/auth/AuthRoutes').then((module) => ({ default: module.AuthRoutes })),
);

const OrganizationPage = lazy(() =>
  import('@/features/admin/OrganizationPage').then((module) => ({ default: module.OrganizationPage })),
);
const MembersPage = lazy(() => import('@/features/admin/MembersPage').then((module) => ({ default: module.MembersPage })));
const RolesPage = lazy(() => import('@/features/admin/RolesPage').then((module) => ({ default: module.RolesPage })));
const AuditPage = lazy(() => import('@/features/admin/AuditPage').then((module) => ({ default: module.AuditPage })));

/** From PROJECT_PROFILE.md. */
const format = createFormatters({ locale: 'en-GB', currency: 'USD', timeZone: 'UTC' });

/** Replace every value with the product's own. Only state what is true. */
const brand: AuthBrand = {
  name: 'Product name',
  headline: 'The headline this product has earned.',
  line: 'One true sentence about what people do here.',
};

function AuthPage() {
  const navigate = useNavigate();
  return (
    <Suspense>
      <AuthRoutes api={authApi} brand={brand} layout="split" onSignedIn={() => void navigate('/', { replace: true })} />
    </Suspense>
  );
}

function RouteError() {
  return <SystemPage kind="error" onRetry={() => window.location.reload()} />;
}

/** List only the sections this person may open. The API refuses the others as well. */
const settings = [
  { to: '/settings/organization', label: 'Organization' },
  { to: '/settings/users', label: 'Users' },
  { to: '/settings/roles', label: 'Roles' },
  { to: '/settings/audit', label: 'Audit log' },
];

const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      {
        path: '/',
        element: (
          <main className="min-h-dvh">
            <Suspense>
              <DashboardPage format={format} />
            </Suspense>
          </main>
        ),
      },
      {
        path: '/settings',
        element: (
          <main className="mx-auto min-h-dvh max-w-screen-2xl">
            <Suspense>
              <SettingsLayout title="Settings" sections={settings} />
            </Suspense>
          </main>
        ),
        children: [
          { index: true, element: <Navigate to="organization" replace /> },
          { path: 'organization', element: <OrganizationPage api={adminApi} /> },
          { path: 'users', element: <MembersPage api={adminApi} format={format} /> },
          { path: 'roles', element: <RolesPage api={adminApi} /> },
          { path: 'audit', element: <AuditPage api={adminApi} format={format} timeZone="UTC" /> },
        ],
      },
      { path: '/auth/*', element: <AuthPage /> },
      {
        path: '/customers',
        element: (
          <main className="mx-auto min-h-dvh max-w-screen-2xl">
            <Suspense>
              <CustomersPage />
            </Suspense>
          </main>
        ),
      },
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
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>
  );
}
