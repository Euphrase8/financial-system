import { api, ApiError, type Single } from '@/lib/api';

export type SignInResult =
  | { status: 'signed_in' }
  | { status: 'code_required'; challenge: string; destination: string };

/** Leave out an optional method to remove its links and pages. */
export interface AuthApi {
  signIn: (input: { email: string; password: string }) => Promise<SignInResult>;
  verifyCode: (input: { challenge: string; code: string }) => Promise<void>;
  resendCode: (input: { challenge: string }) => Promise<void>;
  register?: (input: { name: string; email: string; password: string }) => Promise<void>;
  requestReset?: (input: { email: string }) => Promise<void>;
  resetPassword?: (input: { token: string; password: string }) => Promise<void>;
}

const post = (path: string, body: unknown) => api<void>(path, { method: 'POST', body });

/** The server must implement these endpoints. Session cookies are set by the server. */
export const authApi: AuthApi = {
  signIn: async (body) => (await api<Single<SignInResult>>('/auth/sign-in', { method: 'POST', body })).data,
  verifyCode: (body) => post('/auth/verify', body),
  resendCode: (body) => post('/auth/verify/resend', body),
  register: (body) => post('/auth/register', body),
  requestReset: (body) => post('/auth/password/forgot', body),
  resetPassword: (body) => post('/auth/password/reset', body),
};

/** Server messages are written for people. Anything else is hidden. */
export function messageFor(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong on our side. Try again in a moment.';
}
