import type { AdminApi, AuditEntry, Grant, Member, Organization, Resource, Role, Scope } from '@/features/admin/api';

const wait = (ms = 700) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

const resources: Resource[] = [
  { id: 'orders', label: 'Orders', module: 'Sales', actions: ['view', 'create', 'edit', 'delete', 'approve', 'export'] },
  { id: 'customers', label: 'Customers', module: 'Sales', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { id: 'invoices', label: 'Invoices', module: 'Finance', actions: ['view', 'create', 'edit', 'approve', 'export'] },
  { id: 'payments', label: 'Payments', module: 'Finance', actions: ['view', 'create', 'approve'] },
  { id: 'products', label: 'Products', module: 'Inventory', actions: ['view', 'create', 'edit', 'delete', 'import'] },
  { id: 'users', label: 'Users', module: 'Administration', actions: ['view', 'assign', 'manage'] },
];

const grants = (scope: Scope, actions: Record<string, string[]>): Record<string, Grant> =>
  Object.fromEntries(Object.entries(actions).map(([id, list]) => [id, { scope, actions: list }]));

let roles: Role[] = [
  {
    id: 'admin',
    name: 'Administrator',
    members: 2,
    system: true,
    grants: Object.fromEntries(resources.map(({ id, actions }) => [id, { actions, scope: 'all' as const }])),
  },
  {
    id: 'manager',
    name: 'Branch manager',
    members: 3,
    system: false,
    grants: grants('branch', {
      orders: ['view', 'create', 'edit', 'approve', 'export'],
      customers: ['view', 'create', 'edit', 'export'],
      invoices: ['view', 'approve'],
      products: ['view', 'edit'],
    }),
  },
  {
    id: 'sales',
    name: 'Sales officer',
    members: 4,
    system: false,
    grants: grants('own', { orders: ['view', 'create', 'edit'], customers: ['view', 'create', 'edit'], products: ['view'] }),
  },
  {
    id: 'accountant',
    name: 'Accountant',
    members: 1,
    system: false,
    grants: grants('all', { invoices: ['view', 'create', 'edit', 'export'], payments: ['view', 'create'], orders: ['view'] }),
  },
];

let members: Member[] = (
  [
    ['Neema John', 'admin', 'active', 2],
    ['Juma Bakari', 'manager', 'active', 38],
    ['Asha Mushi', 'sales', 'active', 190],
    ['Baraka Said', 'sales', 'invited', undefined],
    ['Rehema Ally', 'accountant', 'active', 1500],
    ['Daudi Peter', 'sales', 'inactive', 90_000],
    ['Salma Hassan', 'manager', 'active', 4200],
  ] as const
).map(([name, role_id, status, minutes], index) => ({
  id: String(index + 1),
  name,
  email: `${name.toLowerCase().replace(' ', '.')}@example.com`,
  role_id,
  status,
  last_active_at: minutes === undefined ? undefined : ago(minutes),
}));

let organization: Organization = {
  name: 'Euphrase Trading',
  email: 'office@example.com',
  phone: '+255712345678',
  address: 'Plot 12, Sample Road\nDar es Salaam',
  currency: 'TZS',
  time_zone: 'Africa/Dar_es_Salaam',
  first_weekday: 'monday',
  require_mfa: true,
  weekly_summary: false,
};

const actions: Pick<AuditEntry, 'action' | 'record' | 'result' | 'changes'>[] = [
  { action: 'Changed a role', record: 'Asha Mushi', result: 'successful', changes: [{ field: 'Role', from: 'Accountant', to: 'Sales officer' }] },
  {
    action: 'Edited an invoice',
    record: 'Invoice 1042',
    result: 'successful',
    changes: [
      { field: 'Due date', from: '10 Dec 2026', to: '31 Dec 2026' },
      { field: 'Discount', from: '', to: '5%' },
    ],
  },
  { action: 'Tried to sign in', record: 'Own account', result: 'failed', changes: [] },
  { action: 'Exported customers', record: '128 records', result: 'successful', changes: [] },
  { action: 'Approved a purchase order', record: 'Purchase order 208', result: 'successful', changes: [{ field: 'Status', from: 'Pending', to: 'Approved' }] },
  { action: 'Removed access', record: 'Daudi Peter', result: 'successful', changes: [{ field: 'Status', from: 'Active', to: 'Inactive' }] },
];
const audit: AuditEntry[] = Array.from({ length: 46 }, (_, index) => {
  const entry = actions[index % actions.length] ?? actions[0]!;
  return {
    ...entry,
    id: String(index),
    at: ago(12 + index * 173),
    actor: members[(index * 3) % 4]?.name ?? 'Neema John',
    ip: `192.0.2.${10 + (index % 5)}`,
  };
});

/** Invented records in memory. Real ones come from the server. */
export const previewAdmin: AdminApi = {
  resources: async () => {
    await wait();
    return resources;
  },
  roles: async () => {
    await wait();
    return roles;
  },
  saveRole: async (role) => {
    await wait(900);
    if (role.id) {
      roles = roles.map((one) => (one.id === role.id ? { ...one, ...role } : one));
    } else {
      roles = [...roles, { ...role, id: crypto.randomUUID(), members: 0, system: false }];
    }
    return roles.find(({ id }) => id === role.id) ?? roles.at(-1)!;
  },
  members: async () => {
    await wait();
    return members;
  },
  invite: async (emails, role_id) => {
    await wait(900);
    const added = emails.map((email): Member => {
      const name = (email.split('@')[0] ?? email).replace(/[._-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
      return { id: crypto.randomUUID(), name, email, role_id, status: 'invited' };
    });
    members = [...added, ...members];
  },
  updateMember: async (id, change) => {
    await wait();
    members = members.map((one) => (one.id === id ? { ...one, ...change } : one));
  },
  organization: async () => {
    await wait();
    return organization;
  },
  saveOrganization: async (next) => {
    await wait(900);
    organization = next;
  },
  audit: async ({ q, from, to, page }) => {
    await wait(500);
    const found = audit
      .filter((one) => `${one.actor} ${one.action} ${one.record}`.toLowerCase().includes(q.toLowerCase()))
      .filter(({ at }) => (!from || at.slice(0, 10) >= from) && (!to || at.slice(0, 10) <= to));
    const limit = 12;
    return { data: found.slice((page - 1) * limit, page * limit), total: found.length, page, limit };
  },
};
