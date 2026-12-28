import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { createBrowserRouter, Link, Navigate, RouterProvider, ScrollRestoration, useNavigate, useParams } from 'react-router-dom';
import { IconButton } from '@/components/ui/IconButton';
import { Toaster, toast } from '@/components/ui/toast';
import { AuthRoutes } from '@/features/auth/AuthRoutes';
import type { AuthBrand, AuthLayout } from '@/features/auth/AuthShell';
import { previewApi } from './preview-api';
import { ButtonsPage } from './ButtonsPage';
import { layouts } from './designs';
import { HomePage } from './HomePage';
import { LandingPage } from './LandingPage';
import { ConnectionBar } from '@/components/system/SystemPage';
import { StatesPage } from './StatesPage';
import { SystemDemo } from './SystemDemo';
import { InputsPage } from './InputsPage';
import { WorkspaceDemo } from './WorkspaceDemo';
import { cn } from '@/lib/cn';

const brand: AuthBrand = {
  name: 'Euphrase',
  headline: 'Software with nothing left to chance.',
  line: 'One standard for how every product is designed, secured and delivered.',
  points: ['Design', 'Security', 'Delivery'],
};

/** A live view on the home page. It starts at its own top and wears the theme of the page around it. */
const embedded = window.frameElement !== null;
if (embedded) {
  const outer = window.parent.document.documentElement;
  const follow = () => (document.documentElement.dataset.theme = outer.dataset.theme ?? 'light');
  follow();
  new MutationObserver(follow).observe(outer, { attributeFilter: ['data-theme'] });
}

function ThemeButton() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  return (
    <IconButton
      icon={dark ? Sun : Moon}
      label={dark ? 'Use light theme' : 'Use dark theme'}
      onClick={() => {
        document.documentElement.dataset.theme = dark ? 'light' : 'dark';
        setDark(!dark);
      }}
    />
  );
}

function AuthDemo() {
  const { layout } = useParams();
  const navigate = useNavigate();
  const current = layouts.find(({ id }) => id === layout);
  if (!current) return <Navigate to="/" replace />;
  return (
    <AuthRoutes
      api={previewApi}
      brand={brand}
      layout={current.id satisfies AuthLayout}
      onSignedIn={() => {
        toast.success('Signed in', { description: 'This is a preview. No account was used.' });
        void navigate('/');
      }}
      tools={
        <nav aria-label="Layouts" className="flex items-center gap-2 text-xs text-muted sm:gap-3 sm:text-[13px]">
          {layouts.map(({ id, name }) => (
            <Link
              key={id}
              to={`/auth/${id}/sign-in`}
              aria-current={id === current.id ? 'page' : undefined}
              className={cn('py-2 transition-colors hover:text-ink', id === current.id && 'font-medium text-ink')}
            >
              {name}
            </Link>
          ))}
          <ThemeButton />
        </nav>
      }
      footer={<Link to="/">All designs</Link>}
    />
  );
}

const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <>
        <HomePage tools={<ThemeButton />} />
        {!embedded && <ScrollRestoration />}
      </>
    ),
  },
  {
    path: '/landing',
    element: (
      <>
        <LandingPage />
        {!embedded && <ScrollRestoration />}
      </>
    ),
  },
  { path: '/auth/:layout/*', element: <AuthDemo /> },
  { path: '/table', element: <Navigate to="/app/classic/sales/orders" replace /> },
  { path: '/app/:style/*', element: <WorkspaceDemo /> },
  { path: '/system/:kind', element: <SystemDemo /> },
  { path: '/inputs', element: <InputsPage /> },
  { path: '/states', element: <StatesPage /> },
  { path: '/buttons', element: <ButtonsPage /> },
  { path: '*', element: <SystemDemo kind="not-found" /> },
]);

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });

export function App() {
  return (
    <>
      <QueryClientProvider client={client}>
        <ConnectionBar />
        <RouterProvider router={router} />
      </QueryClientProvider>
      <Toaster />
    </>
  );
}
