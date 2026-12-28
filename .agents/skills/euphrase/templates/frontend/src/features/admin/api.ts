import type { Change } from '@/components/record/Timeline';
import { api, type Page, type Single } from '@/lib/api';

/** How far a permission reaches. The query applies it on the server. */
export type Scope = 'all' | 'branch' | 'own';

/** One thing people work with, and what can be done to it. From the server's own list. */
export interface Resource {
  id: string;
  label: string;
  module: string;
  actions: string[];
}

export interface Grant {
  actions: string[];
  scope: Scope;
}

export interface Role {
  id: string;
  name: string;
  members: number;
  /** Built in. Can be viewed and copied, not changed. */
  system: boolean;
  grants: Record<string, Grant>;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  role_id: string;
  status: 'active' | 'invited' | 'inactive';
  last_active_at?: string;
}

export interface Organization {
  name: string;
  email: string;
  phone: string;
  address: string;
  currency: string;
  time_zone: string;
  first_weekday: 'monday' | 'sunday';
  require_mfa: boolean;
  weekly_summary: boolean;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  record: string;
  result: 'successful' | 'failed';
  ip: string;
  changes: Change[];
}

export interface AuditFilter {
  q: string;
  from?: string;
  to?: string;
  page: number;
}

export interface AdminApi {
  resources: () => Promise<Resource[]>;
  roles: () => Promise<Role[]>;
  /** An empty id creates the role. */
  saveRole: (role: Pick<Role, 'id' | 'name' | 'grants'>) => Promise<Role>;
  members: () => Promise<Member[]>;
  invite: (emails: string[], roleId: string) => Promise<void>;
  updateMember: (id: string, change: Partial<Pick<Member, 'role_id' | 'status'>>) => Promise<void>;
  organization: () => Promise<Organization>;
  saveOrganization: (organization: Organization) => Promise<void>;
  audit: (filter: AuditFilter) => Promise<Page<AuditEntry>>;
}

const data = async <T>(request: Promise<Single<T>>) => (await request).data;

/** Every route checks the caller's permission and records the change. */
export const adminApi: AdminApi = {
  resources: () => data(api<Single<Resource[]>>('/permissions')),
  roles: () => data(api<Single<Role[]>>('/roles')),
  saveRole: ({ id, ...body }) =>
    data(api<Single<Role>>(id ? `/roles/${id}` : '/roles', { method: id ? 'PUT' : 'POST', body })),
  members: () => data(api<Single<Member[]>>('/members')),
  invite: (emails, role_id) => api('/invitations', { method: 'POST', body: { emails, role_id } }),
  updateMember: (id, body) => api(`/members/${id}`, { method: 'PATCH', body }),
  organization: () => data(api<Single<Organization>>('/organization')),
  saveOrganization: (body) => api('/organization', { method: 'PUT', body }),
  audit: ({ q, from, to, page }) => api<Page<AuditEntry>>('/audit', { query: { q, from, to, page, limit: 20 } }),
};

export const message = (cause: unknown) => (cause instanceof Error ? cause.message : 'It did not work. Try again.');
