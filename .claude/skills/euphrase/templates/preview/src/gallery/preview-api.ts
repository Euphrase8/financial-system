import type { AuthApi } from '@/features/auth/api';
import { ApiError } from '@/lib/api';

const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 900));

/** Preview only. Nothing is sent or stored. */
export const previewApi: AuthApi = {
  signIn: async ({ password }) => {
    await wait();
    if (password === 'wrong') throw new ApiError(401, 'invalid', 'Email or password is incorrect');
    return { status: 'code_required', challenge: 'preview', destination: 'your email' };
  },
  verifyCode: async ({ code }) => {
    await wait();
    if (code === '000000') throw new ApiError(422, 'invalid', 'That code is not right. Check it and try again.');
  },
  resendCode: wait,
  register: wait,
  requestReset: wait,
  resetPassword: wait,
};
