import { api, type Single } from '@/lib/api';

export interface Me {
  id: string;
  name: string;
  email: string;
  currency: string;
  time_zone: string;
  /** Minor units. */
  daily_limit: number;
  /** Minor units. */
  emergency_minimum: number;
  setup_completed_at: string | null;
  created_at: string;
}

export interface MeChanges {
  name?: string;
  daily_limit?: number;
  emergency_minimum?: number;
  setup_completed?: true;
}

export const identityApi = {
  me: async (signal?: AbortSignal) => (await api<Single<Me>>('/me', { signal })).data,
  update: async (body: MeChanges) => (await api<Single<Me>>('/me', { method: 'PATCH', body })).data,
  changePassword: (body: { current: string; new: string }) => api<void>('/me/password', { method: 'POST', body }),
  signOut: () => api<void>('/auth/sign-out', { method: 'POST' }),
  exportAll: () => api<Record<string, unknown>>('/me/export', { timeoutMs: 60_000 }),
  remove: (password: string) => api<void>('/me', { method: 'DELETE', body: { password } }),
};
