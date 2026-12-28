import { z } from 'zod';
import { api, ApiError, type Single } from '@/lib/api';
import { quick, type Quick } from '@/lib/quick';

export type SignInResult =
  | { status: 'signed_in' }
  /** Without a destination the code comes from an authenticator app, or is a recovery code. */
  | { status: 'code_required'; challenge: string; destination?: string };

/** Leave out an optional method to remove its links and pages. */
export interface AuthApi {
  signIn: (input: { email: string; password: string }) => Promise<SignInResult>;
  verifyCode: (input: { challenge: string; code: string }) => Promise<void>;
  resendCode?: (input: { challenge: string }) => Promise<void>;
  register?: (input: { name: string; email: string; password: string }) => Promise<void>;
  requestReset?: (input: { email: string }) => Promise<void>;
  resetPassword?: (input: { token: string; password: string }) => Promise<void>;
  verifyEmail?: (input: { token: string }) => Promise<void>;
  /** The PIN, fingerprint or face that opens the app on a device that is known. */
  quick?: Pick<Quick, 'faceName' | 'askAtOnce' | 'stopFace' | 'known' | 'offer' | 'later' | 'setPin' | 'turnOnFace' | 'openWithPin' | 'openWithFace' | 'forgotPin' | 'notMe'>;
}

const post = (path: string, body: unknown) => api<void>(path, { method: 'POST', body });

/** Session cookies are set by the server. */
export const authApi: AuthApi = {
  signIn: async (body) => (await api<Single<SignInResult>>('/auth/sign-in', { method: 'POST', body })).data,
  verifyCode: (body) => post('/auth/verify', body),
  register: (body) => post('/auth/register', body),
  requestReset: (body) => post('/auth/forgot-password', body),
  resetPassword: (body) => post('/auth/reset-password', body),
  verifyEmail: (body) => post('/auth/verify-email', body),
  quick,
};

/** What this server can do. Without a mail company nobody can reset a password by email. */
export const authOptions = async () => (await api<Single<{ recovery: boolean; two_step: boolean }>>('/auth/options')).data;

const bytes = (text: string) => new TextEncoder().encode(text).length;

/** The same limits as the server. bcrypt reads at most 72 bytes. */
export const newPassword = z
  .string()
  .min(12, 'Use at least 12 characters')
  .refine((value) => bytes(value) <= 72, 'Use at most 72 characters');

/** Server messages are written for people. Anything else is hidden. */
export function messageFor(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong on our side. Try again in a moment.';
}
