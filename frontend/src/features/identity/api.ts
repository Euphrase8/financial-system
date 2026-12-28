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
  email_verified: boolean;
  two_step: boolean;
}

export interface Device {
  id: string;
  name: string;
  current: boolean;
  signed_in_at: string;
  last_seen_at: string;
}

export interface Passkey {
  id: string;
  name: string;
  created_at: string;
  last_used_at: string | null;
}

/** A device whose PIN opens the account. */
export interface PinDevice extends Passkey {
  current: boolean;
}

export interface TwoStepStart {
  secret: string;
  /** Opens an authenticator app that is on the same phone. */
  link: string;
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
  sendVerification: () => api<void>('/me/email/verify', { method: 'POST' }),
  devices: async (signal?: AbortSignal) => (await api<Single<Device[]>>('/me/devices', { signal })).data,
  signOutDevice: (id: string) => api<void>(`/me/devices/${id}`, { method: 'DELETE' }),
  passkeys: async (signal?: AbortSignal) => (await api<Single<Passkey[]>>('/me/passkeys', { signal })).data,
  removePasskey: (id: string) => api<void>(`/me/passkeys/${id}`, { method: 'DELETE' }),
  pins: async (signal?: AbortSignal) => (await api<Single<PinDevice[]>>('/me/pins', { signal })).data,
  removePin: (id: string) => api<void>(`/me/pins/${id}`, { method: 'DELETE' }),
  startTwoStep: async (password: string) => (await api<Single<TwoStepStart>>('/me/two-step', { method: 'POST', body: { password } })).data,
  confirmTwoStep: async (code: string) =>
    (await api<Single<{ recovery_codes: string[] }>>('/me/two-step/confirm', { method: 'POST', body: { code } })).data.recovery_codes,
  stopTwoStep: (password: string) => api<void>('/me/two-step', { method: 'DELETE', body: { password } }),
};
