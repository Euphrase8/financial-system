import type { AuthLayout } from '@/features/auth/AuthShell';

export const layouts: { id: AuthLayout; name: string; fits: string }[] = [
  { id: 'split', name: 'Split', fits: 'Customer products and SaaS' },
  { id: 'card', name: 'Card', fits: 'Intranets and staff tools' },
  { id: 'spotlight', name: 'Spotlight', fits: 'Developer tools and small products' },
  { id: 'immersive', name: 'Immersive', fits: 'Hospitality, property and events' },
];

interface Design {
  to: string;
  name: string;
  fits: string;
}

/** Everything the gallery holds, in the order people choose: components, work, frames, sign-in, system. */
export const designs: { id: string; name: string; items: Design[] }[] = [
  {
    id: 'components',
    name: 'Components',
    items: [
      { to: '/buttons', name: 'Buttons', fits: 'Press, wait, done or try again' },
      { to: '/inputs', name: 'Inputs', fits: 'Text, money, phones, files, dates and search' },
      { to: '/states', name: 'States', fits: 'Loading, empty, failed and working' },
    ],
  },
  {
    id: 'pages',
    name: 'Work pages',
    items: [
      { to: '/app/classic', name: 'Analytics home', fits: 'Trends, comparisons and what to do next' },
      { to: '/app/classic/sales/orders', name: 'Table', fits: 'Filters, columns, saved views, import, export' },
      { to: '/app/classic/finance/invoices/1042', name: 'Record page', fits: 'Details, activity, comments and files' },
      { to: '/app/classic/finance/invoices/new', name: 'Line items', fits: 'Invoices with exact totals' },
      { to: '/app/classic/people/new-employee', name: 'Step by step', fits: 'Long forms that lose nothing' },
      { to: '/app/classic/work/approvals', name: 'Approvals', fits: 'Decide one after another' },
      { to: '/app/classic/work/tasks', name: 'Board', fits: 'Stages you drag work through' },
      { to: '/app/classic/work/calendar', name: 'Calendar', fits: 'Month, week and list' },
      { to: '/app/classic/settings/roles', name: 'Roles', fits: 'Who can do what' },
      { to: '/app/classic/settings/users', name: 'Users', fits: 'Invite, change role, switch off' },
      { to: '/app/classic/settings/audit', name: 'Audit log', fits: 'Who changed what, and when' },
      { to: '/app/classic/finance/invoices/1042/print', name: 'Print and PDF', fits: 'A clean A4 page from any theme' },
    ],
  },
  {
    id: 'frames',
    name: 'Sidebars',
    items: [
      { to: '/app/classic', name: 'Classic', fits: 'Most business systems. Folds to icons' },
      { to: '/app/rail', name: 'Rail', fits: 'Large systems with many modules' },
      { to: '/app/floating', name: 'Floating', fits: 'Branded customer products' },
    ],
  },
  {
    id: 'sign-in',
    name: 'Sign-in',
    items: [
      ...layouts.map(({ id, name, fits }) => ({ to: `/auth/${id}/sign-in`, name, fits })),
      { to: '/auth/card/register', name: 'Register', fits: 'A new account, checked while typing' },
      { to: '/auth/card/forgot-password', name: 'Forgot password', fits: 'A safe way back in' },
    ],
  },
  {
    id: 'public',
    name: 'Public and system',
    items: [
      { to: '/landing', name: 'Landing page', fits: 'Motion on scroll for a public site' },
      { to: '/system/not-found', name: 'Not found', fits: 'Also no access, offline, error and maintenance' },
      { to: '/system/maintenance', name: 'Maintenance', fits: 'Comes back by itself' },
    ],
  },
];
