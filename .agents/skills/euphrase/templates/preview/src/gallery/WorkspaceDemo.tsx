import { Boxes, ChartNoAxesColumn, House, Landmark, Moon, Settings, ShoppingCart, SquareCheckBig, Sun, Users } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AppShell, type SidebarStyle } from '@/components/shell/AppShell';
import type { NavArea } from '@/components/shell/navigation';
import { PageHeader } from '@/components/shared/PageHeader';
import { SettingsLayout } from '@/components/shared/SettingsLayout';
import { SystemPage } from '@/components/system/SystemPage';
import { NotificationCenter, type Notification } from '@/components/work/NotificationCenter';
import { IconButton } from '@/components/ui/IconButton';
import { cn } from '@/lib/cn';
import { AuditPage } from '@/features/admin/AuditPage';
import { MembersPage } from '@/features/admin/MembersPage';
import { OrganizationPage } from '@/features/admin/OrganizationPage';
import { RolesPage } from '@/features/admin/RolesPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { createFormatters } from '@/lib/format';
import { previewDashboard } from './analytics';
import { OrdersPage } from './OrdersPage';
import { previewAdmin } from './preview-admin';
import { InvoicePage, InvoicesPage, NewEmployeePage, NewInvoicePage, PrintInvoicePage } from './RecordPages';
import { ApprovalsPage, BoardPage, CalendarPage } from './WorkPages';

export const sidebars: { id: SidebarStyle; name: string; fits: string }[] = [
  { id: 'classic', name: 'Classic', fits: 'Most business systems. Folds to icons' },
  { id: 'rail', name: 'Rail', fits: 'Large systems with many modules' },
  { id: 'floating', name: 'Floating', fits: 'Branded customer products' },
];

const map = {
  Work: [SquareCheckBig, ['Approvals', 'Tasks', 'Calendar']],
  Sales: [ShoppingCart, ['Orders', 'Quotes', 'Customers', 'Returns', 'Price lists']],
  Inventory: [Boxes, ['Products', 'Stock levels', 'Transfers', 'Suppliers', 'Purchase orders']],
  Finance: [Landmark, ['Invoices', 'Payments', 'Expenses', 'Bank accounts']],
  People: [Users, ['New employee', 'Employees', 'Leave', 'Payroll', 'Attendance']],
  Reports: [ChartNoAxesColumn, ['Sales report', 'Stock report', 'Finance report']],
} as const;

const format = createFormatters({ locale: 'en-GB', currency: 'TZS', timeZone: 'Africa/Dar_es_Salaam' });

const slug = (text: string) => text.toLowerCase().replaceAll(' ', '-');

function areasFor(base: string): NavArea[] {
  return [
    { label: 'Home', icon: House, to: base },
    ...Object.entries(map).map(([label, [icon, pages]]) => {
      const items = pages.map((page) => ({ label: page, to: `${base}/${slug(label)}/${slug(page)}` }));
      return { label, icon, to: items[0]?.to ?? base, pages: items };
    }),
    { label: 'Settings', icon: Settings, to: `${base}/settings` },
  ];
}

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

function useNotifications(base: string) {
  const [items, setItems] = useState<Notification[]>(() => [
    { id: '1', title: 'Purchase order 208 waits for your approval', at: ago(3), read: false, to: `${base}/work/approvals` },
    { id: '2', title: 'Juma Bakari commented on invoice 1042', at: ago(26), read: false, to: `${base}/finance/invoices/1042?tab=comments` },
    { id: '3', title: 'Invoice 1040 is overdue', at: ago(30), read: true, to: `${base}/finance/invoices/1040` },
    { id: '4', title: 'Your export is ready', at: ago(75), read: true, to: `${base}/sales/orders` },
  ]);
  return (
    <NotificationCenter
      items={items}
      format={format}
      onRead={(ids) => setItems((all) => all.map((item) => (ids.includes(item.id) ? { ...item, read: true } : item)))}
      settingsTo={`${base}/settings/organization`}
    />
  );
}

function Footer({ bell }: { bell: ReactNode }) {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  return (
    <div className="flex items-center justify-between pl-3 text-[13px]">
      <Link to="/" className="text-muted transition-colors hover:text-ink">
        All designs
      </Link>
      <span className="flex items-center">
        {bell}
        <IconButton
          icon={dark ? Sun : Moon}
          label={dark ? 'Use light theme' : 'Use dark theme'}
          onClick={() => {
            document.documentElement.dataset.theme = dark ? 'light' : 'dark';
            setDark(!dark);
          }}
        />
      </span>
    </div>
  );
}

export function WorkspaceDemo() {
  const { style } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const bell = useNotifications(`/app/${style}`);
  const load = useMemo(() => previewDashboard(`/app/${style}`), [style]);
  const current = sidebars.find(({ id }) => id === style);
  if (!current) return <Navigate to="/" replace />;
  const base = `/app/${current.id}`;
  const areas = areasFor(base);
  const page = areas.flatMap((area) => area.pages ?? [area]).find(({ to }) => to === pathname);
  const invoices = `${base}/finance/invoices`;
  // Settings keeps its inner menu in place while its pages change.
  const key = pathname.startsWith(`${base}/settings`) ? 'settings' : pathname;

  return (
    <AppShell
      sidebar={current.id}
      areas={areas}
      logo={<span className="text-base font-semibold tracking-tight">Euphrase</span>}
      mark={<span className="grid size-9 place-items-center rounded-md bg-accent font-semibold text-accent-ink">E</span>}
      footer={<Footer bell={bell} />}
      tools={bell}
    >
      <div key={key} className="animate-step print:animate-none">
        <Routes>
          <Route index element={<DashboardPage format={format} load={load} />} />
          <Route path="sales/orders" element={<OrdersPage />} />
          <Route path="work/approvals" element={<ApprovalsPage />} />
          <Route path="work/tasks" element={<BoardPage />} />
          <Route path="work/calendar" element={<CalendarPage />} />
          <Route path="finance/invoices" element={<InvoicesPage base={invoices} />} />
          <Route path="finance/invoices/new" element={<NewInvoicePage base={invoices} />} />
          <Route path="finance/invoices/:number" element={<InvoicePage base={invoices} />} />
          <Route path="finance/invoices/:number/print" element={<PrintInvoicePage base={invoices} />} />
          <Route path="people/new-employee" element={<NewEmployeePage onDone={() => void navigate(`${base}/settings/users`)} />} />
          <Route path="settings" element={<SettingsLayout title="Settings" sections={sectionsFor(base)} />}>
            <Route index element={<Navigate to="organization" replace />} />
            <Route path="organization" element={<OrganizationPage api={previewAdmin} />} />
            <Route path="users" element={<MembersPage api={previewAdmin} format={format} myId="1" />} />
            <Route path="roles" element={<RolesPage api={previewAdmin} />} />
            <Route path="audit" element={<AuditPage api={previewAdmin} format={format} timeZone="Africa/Dar_es_Salaam" />} />
          </Route>
          <Route
            path="*"
            element={page ? <SamplePage title={page.label} current={current.id} /> : <SystemPage inside kind="not-found" homeTo={base} />}
          />
        </Routes>
      </div>
    </AppShell>
  );
}

const sectionsFor = (base: string) =>
  [
    ['organization', 'Organization'],
    ['users', 'Users'],
    ['roles', 'Roles'],
    ['audit', 'Audit log'],
  ].map(([path = '', label = '']) => ({ to: `${base}/settings/${path}`, label }));

function SamplePage({ title, current }: { title: string; current: SidebarStyle }) {
  return (
    <>
      <PageHeader title={title} />
      <section className="max-w-2xl px-4 py-8 sm:px-6">
        <h2 className="text-base font-semibold">Sidebar style</h2>
        <ul className="mt-3 border-t border-line">
          {sidebars.map(({ id, name, fits }) => (
            <li key={id}>
              <Link
                to={`/app/${id}`}
                aria-current={id === current ? 'true' : undefined}
                className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 border-b border-line py-3 transition-colors hover:text-accent"
              >
                <span className={cn('font-medium', id === current && 'text-accent')}>{name}</span>
                <span className="text-muted">{fits}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-6">
          <Link to={`/app/${current}/sales/orders`} className="font-medium text-accent hover:text-accent-hover">
            Open the orders table
          </Link>
        </p>
      </section>
    </>
  );
}
