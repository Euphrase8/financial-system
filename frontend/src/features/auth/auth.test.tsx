import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from '@/components/ui/toast';
import { ApiError } from '@/lib/api';
import type { AuthApi } from './api';
import { AuthRoutes } from './AuthRoutes';
import type { AuthLayout } from './AuthShell';

const brand = { name: 'Northwind', headline: 'Headline', line: 'Line' };

function setup(overrides: { [Key in keyof AuthApi]?: AuthApi[Key] | undefined } = {}, path = '/auth/sign-in', layout: AuthLayout = 'split') {
  const api = {
    signIn: vi.fn<AuthApi['signIn']>().mockResolvedValue({ status: 'signed_in' }),
    verifyCode: vi.fn<AuthApi['verifyCode']>().mockResolvedValue(),
    resendCode: vi.fn<NonNullable<AuthApi['resendCode']>>().mockResolvedValue(),
    register: vi.fn<NonNullable<AuthApi['register']>>().mockResolvedValue(),
    requestReset: vi.fn<NonNullable<AuthApi['requestReset']>>().mockResolvedValue(),
    resetPassword: vi.fn<NonNullable<AuthApi['resetPassword']>>().mockResolvedValue(),
    ...overrides,
  };
  const onSignedIn = vi.fn<() => void>();
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/auth/*" element={<AuthRoutes api={api} brand={brand} layout={layout} onSignedIn={onSignedIn} />} />
      </Routes>
      <Toaster />
    </MemoryRouter>,
  );
  return { api, onSignedIn };
}

async function signIn() {
  await userEvent.type(screen.getByLabelText('Email'), ' asha@example.com ');
  await userEvent.type(screen.getByLabelText('Password'), 'secret{Enter}');
}

const needsCode = { status: 'code_required', challenge: 'c1', destination: 'a***@example.com' } as const;

describe('auth pages', () => {
  it.each<AuthLayout>(['split', 'card', 'spotlight', 'month'])('signs in with the %s layout', async (layout) => {
    const { api, onSignedIn } = setup({}, '/auth/sign-in', layout);
    await signIn();
    expect(await screen.findByRole('status')).toHaveTextContent("You're signed in");
    expect(api.signIn).toHaveBeenCalledWith({ email: 'asha@example.com', password: 'secret' });
    await waitFor(() => expect(onSignedIn).toHaveBeenCalledOnce(), { timeout: 2000 });
  });

  it('shows a refusal once and returns to the password', async () => {
    setup({ signIn: () => Promise.reject(new ApiError(401, 'invalid', 'Email or password is incorrect')) });
    await signIn();
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect');
    expect(screen.getByLabelText('Password')).toHaveFocus();
    expect(screen.getByLabelText<HTMLInputElement>('Email').value).toContain('asha@example.com');
  });

  it('hides unexpected error details', async () => {
    setup({ signIn: () => Promise.reject(new Error('SQL 42P01')) });
    await signIn();
    expect(await screen.findByRole('alert')).not.toHaveTextContent('SQL');
  });

  it('accepts a pasted code with spaces and submits it once', async () => {
    const { api } = setup({ signIn: () => Promise.resolve(needsCode) });
    await signIn();
    expect(await screen.findByLabelText('Verification code')).toHaveFocus();
    await userEvent.paste('123 456');
    expect(await screen.findByText("You're signed in")).toBeInTheDocument();
    expect(api.verifyCode).toHaveBeenCalledExactlyOnceWith({ challenge: 'c1', code: '123456' });
  });

  it('clears a wrong code, explains it and stays ready to type', async () => {
    setup({
      signIn: () => Promise.resolve(needsCode),
      verifyCode: () => Promise.reject(new ApiError(422, 'invalid', 'That code is not right')),
    });
    await signIn();
    const input = await screen.findByLabelText('Verification code');
    await userEvent.type(input, '000000');
    await waitFor(() => expect(input).toHaveAccessibleDescription('That code is not right'));
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
  });

  it('gives the same answer for any address when resetting', async () => {
    const { api } = setup();
    await userEvent.click(screen.getByRole('link', { name: 'Forgot password?' }));
    expect(screen.getByRole('heading', { name: 'Reset your password' })).toHaveFocus();
    await userEvent.type(screen.getByLabelText('Email'), 'nobody@example.com{Enter}');
    expect(await screen.findByRole('status')).toHaveTextContent('If nobody@example.com can be used');
    expect(api.requestReset).toHaveBeenCalledOnce();
  });

  it('changes a password with the token from the link, then confirms with a toast', async () => {
    const { api } = setup({}, '/auth/reset-password#token=t1');
    await userEvent.type(screen.getByLabelText('New password'), 'short{Enter}');
    expect(await screen.findByText('Use at least 12 characters')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('New password'), ' but longer now{Enter}');
    expect(await screen.findByText('Password changed')).toBeInTheDocument();
    expect(api.resetPassword).toHaveBeenCalledWith({ token: 't1', password: 'short but longer now' });
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('offers a new link when the token is missing', () => {
    setup({}, '/auth/reset-password');
    expect(screen.getByRole('link', { name: 'Request a new link' })).toBeInTheDocument();
  });

  it('creates an account and goes straight in', async () => {
    const { api, onSignedIn } = setup({}, '/auth/register');
    await userEvent.type(screen.getByLabelText('Full name'), 'Asha');
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'long enough password{Enter}');
    expect(await screen.findByRole('status')).toHaveTextContent('Your account is ready');
    expect(api.register).toHaveBeenCalledWith({ name: 'Asha', email: 'asha@example.com', password: 'long enough password' });
    await waitFor(() => expect(onSignedIn).toHaveBeenCalledOnce(), { timeout: 2000 });
  });

  it('puts a taken email beside its field and keeps what was typed', async () => {
    const taken = new ApiError(409, 'conflict', 'Taken', { email: 'This email already has an account' });
    setup({ register: () => Promise.reject(taken) }, '/auth/register');
    await userEvent.type(screen.getByLabelText('Full name'), 'Asha');
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'long enough password{Enter}');
    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('This email already has an account'));
    expect(screen.getByLabelText('Full name')).toHaveValue('Asha');
  });

  it('removes links and pages the product does not support', async () => {
    setup({ register: undefined, requestReset: undefined }, '/auth/register');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('takes a recovery code when the phone is gone', async () => {
    const verifyCode = vi
      .fn<AuthApi['verifyCode']>()
      .mockRejectedValueOnce(new ApiError(422, 'invalid', 'Check the fields', { code: 'This code is not right' }))
      .mockResolvedValue();
    const { onSignedIn } = setup({ signIn: () => Promise.resolve({ status: 'code_required', challenge: 'c1' }), resendCode: undefined, verifyCode });
    await signIn();
    expect(await screen.findByText(/authenticator app/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Use a recovery code' }));
    await userEvent.type(screen.getByLabelText('Recovery code'), 'abcd-efgh-2345{Enter}');
    expect(await screen.findByText('This code is not right')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Recovery code'), 'abcd-efgh-2346{Enter}');
    await waitFor(() => expect(onSignedIn).toHaveBeenCalledOnce(), { timeout: 3000 });
    expect(verifyCode).toHaveBeenLastCalledWith({ challenge: 'c1', code: 'abcd-efgh-2346' });
  });

  it('confirms an email only after a press', async () => {
    const verifyEmail = vi.fn<NonNullable<AuthApi['verifyEmail']>>().mockResolvedValue();
    setup({ verifyEmail }, '/auth/verify-email#token=t1');
    const button = await screen.findByRole('button', { name: 'Confirm' });
    expect(verifyEmail).not.toHaveBeenCalled();
    await userEvent.click(button);
    expect(await screen.findByRole('status')).toHaveTextContent('Email confirmed');
    expect(verifyEmail).toHaveBeenCalledExactlyOnceWith({ token: 't1' });
  });

  const person = { id: 'u1', name: 'Asha Juma' };
  function quickly(changes: Partial<NonNullable<AuthApi['quick']>> = {}) {
    return {
      faceName: 'Face ID or Touch ID',
      askAtOnce: () => false,
      stopFace: vi.fn(),
      known: vi.fn<NonNullable<AuthApi['quick']>['known']>(() => undefined),
      offer: vi.fn(() => Promise.resolve({ person, pin: true, face: true })),
      later: vi.fn(),
      setPin: vi.fn(() => Promise.resolve()),
      turnOnFace: vi.fn<NonNullable<AuthApi['quick']>['turnOnFace']>().mockResolvedValue(),
      openWithPin: vi.fn<(pin: string) => Promise<void>>().mockResolvedValue(),
      openWithFace: vi.fn<() => Promise<void>>().mockResolvedValue(),
      forgotPin: vi.fn(() => Promise.resolve()),
      notMe: vi.fn(() => Promise.resolve()),
      ...changes,
    };
  }
  const known = { id: 'u1', name: 'Asha', pin: true, face: true };
  const press = async (pin: string) => {
    for (const digit of pin) await userEvent.click(screen.getByRole('button', { name: digit }));
  };

  it('sets a PIN after a password, then offers the fingerprint or face', async () => {
    const quick = quickly();
    const { onSignedIn } = setup({ quick });
    expect(screen.queryByRole('button', { name: /^Use / })).not.toBeInTheDocument();
    await signIn();
    await screen.findByRole('heading', { name: 'Create a PIN' }, { timeout: 3000 });
    await press('1234');
    expect(await screen.findByRole('alert')).toHaveTextContent('too easy');
    await press('4826');
    await screen.findByRole('heading', { name: 'Repeat your PIN' });
    await press('4827');
    expect(await screen.findByRole('alert')).toHaveTextContent('different');
    await press('4826');
    await screen.findByRole('heading', { name: 'Repeat your PIN' });
    await userEvent.keyboard('4826');
    await screen.findByRole('button', { name: 'Turn on Face ID or Touch ID' });
    expect(quick.setPin).toHaveBeenCalledExactlyOnceWith(person, 'secret', '4826');
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it('offers only the fingerprint or face on a computer', async () => {
    const turnOnFace = vi.fn<NonNullable<AuthApi['quick']>['turnOnFace']>().mockRejectedValueOnce(new Error('It was stopped')).mockResolvedValue();
    const quick = quickly({ turnOnFace, offer: vi.fn(() => Promise.resolve({ person, pin: false, face: true })) });
    const { onSignedIn } = setup({ quick });
    await signIn();
    const turnOn = await screen.findByRole('button', { name: 'Turn on Face ID or Touch ID' }, { timeout: 3000 });
    await userEvent.click(turnOn);
    expect(await screen.findByRole('alert')).toHaveTextContent('It was stopped');
    await waitFor(() => expect(turnOn).toHaveAttribute('data-state', 'idle'), { timeout: 4000 });
    await userEvent.click(turnOn);
    await waitFor(() => expect(onSignedIn).toHaveBeenCalled(), { timeout: 3000 });
    expect(quick.turnOnFace).toHaveBeenLastCalledWith(person, 'secret');
  });

  it('skips what the person does not want', async () => {
    const quick = quickly();
    const { onSignedIn } = setup({ quick });
    await signIn();
    await userEvent.click(await screen.findByRole('button', { name: 'Not now' }, { timeout: 3000 }));
    expect(quick.later).toHaveBeenLastCalledWith('pin');
    await screen.findByRole('button', { name: 'Turn on Face ID or Touch ID' });
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(quick.later).toHaveBeenLastCalledWith('face');
    expect(onSignedIn).toHaveBeenCalledOnce();
  });

  it('greets a known person, who opens with the PIN', async () => {
    const quick = quickly({ known: () => known, openWithPin: vi.fn<(pin: string) => Promise<void>>().mockRejectedValueOnce(new Error('Wrong PIN. 4 tries left')).mockResolvedValue() });
    const { onSignedIn } = setup({ quick });
    expect(screen.getByRole('heading', { name: 'Enter your PIN' })).toBeInTheDocument();
    expect(screen.getByText('Asha')).toBeInTheDocument();
    await press('48');
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await press('999');
    expect(await screen.findByRole('alert')).toHaveTextContent('4 tries left');
    expect(quick.openWithPin).toHaveBeenLastCalledWith('4999');
    expect(onSignedIn).not.toHaveBeenCalled();
    await press('4826');
    await waitFor(() => expect(onSignedIn).toHaveBeenCalledOnce());
  });

  it('opens with the fingerprint or face, and says why it failed', async () => {
    const quick = quickly({ known: () => known, openWithFace: vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('It was stopped, or took too long. Try again.')).mockResolvedValue() });
    const { onSignedIn } = setup({ quick });
    await userEvent.click(screen.getByRole('button', { name: 'Use Face ID or Touch ID' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('It was stopped');
    await userEvent.click(screen.getByRole('button', { name: 'Use Face ID or Touch ID' }));
    await waitFor(() => expect(onSignedIn).toHaveBeenCalledOnce());
  });

  it('asks for the fingerprint or face at once, and stays quiet when the browser wants a tap', async () => {
    const quick = quickly({ known: () => known, askAtOnce: () => true, openWithFace: vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('It was stopped')).mockResolvedValue() });
    const { onSignedIn } = setup({ quick });
    await waitFor(() => expect(quick.openWithFace).toHaveBeenCalledOnce());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Use Face ID or Touch ID' })).not.toHaveAttribute('aria-busy'));
    await userEvent.click(screen.getByText('Welcome back,', { exact: false, selector: 'p' }));
    expect(await screen.findByText('Welcome back, Asha')).toBeInTheDocument();
    await waitFor(() => expect(onSignedIn).toHaveBeenCalledOnce());
  });

  it.each([
    ['Forgot PIN?', 'forgotPin'],
    ['Not Asha?', 'notMe'],
  ] as const)('goes back to the password after "%s"', async (name, method) => {
    let now: typeof known | undefined = known;
    const forget = vi.fn(() => {
      now = undefined;
      return Promise.resolve();
    });
    setup({ quick: quickly({ known: () => now, [method]: forget }) });
    await userEvent.click(screen.getByRole('button', { name }));
    expect(await screen.findByLabelText('Password')).toBeInTheDocument();
    expect(forget).toHaveBeenCalledOnce();
  });

  it('asks for the password once the PIN is blocked', async () => {
    let now = known;
    const openWithPin = () => {
      now = { ...known, pin: false, face: false };
      return Promise.reject(new Error('Too many wrong PINs. Sign in with your password.'));
    };
    setup({ quick: quickly({ known: () => (now.pin ? now : undefined), openWithPin }) });
    await press('4826');
    expect(await screen.findByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByText(/Too many wrong PINs/)).toBeInTheDocument();
  });
});
