import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { api, type Single } from './api';

interface Question<T> {
  question: string;
  options: T;
}

export const canUsePasskeys = (): boolean => browserSupportsWebAuthn();

/** What the person calls it on this device. */
export function quickName(): string {
  const { userAgent, maxTouchPoints } = navigator;
  // An iPad says that it is a Mac, but a Mac has no touch screen.
  if (/iPhone|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'Face ID or Touch ID';
  if (/Macintosh/.test(userAgent)) return 'Touch ID';
  return /Windows NT/.test(userAgent) ? 'Windows Hello' : 'fingerprint or face';
}

/** "on" or "later". It names nobody, so it stays after a sign-out. */
const KEY = 'quick-sign-in';

function remember(choice?: 'on' | 'later') {
  try {
    if (choice) localStorage.setItem(KEY, choice);
    else localStorage.removeItem(KEY);
  } catch {
    // Without storage the offer shows again.
  }
}

function remembered(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export const quickSignIn = {
  name: quickName(),
  /** Asks once per device, where a fingerprint, face or device code is set up. Another person on it is asked too. */
  ready: async (): Promise<boolean> => {
    const choice = remembered();
    if (!canUsePasskeys() || choice === 'later' || !(await platformAuthenticatorIsAvailable())) return false;
    return choice === null || (await api<Single<unknown[]>>('/me/passkeys')).data.length === 0;
  },
  turnOn: async (password: string): Promise<void> => {
    remember();
    await addPasskey(password).catch((cause: unknown) => {
      // The device already knows this account, which is what the person wanted.
      if (remembered() !== 'on') throw cause;
    });
  },
  later: () => remember('later'),
  forget: () => remember(),
};

const named = (cause: unknown, name: string) => cause instanceof Error && (cause.name === name || (cause.cause instanceof Error && cause.cause.name === name));

/** The browser's own messages are technical. */
function plain(cause: unknown): Error {
  if (named(cause, 'InvalidStateError')) {
    remember('on');
    return new Error('It is already on for this device');
  }
  if (named(cause, 'SecurityError')) return new Error('It works only at the secure address of the app');
  if (named(cause, 'NotSupportedError') || named(cause, 'ConstraintError')) return new Error('Set up a screen lock, fingerprint or face in the settings of your device first');
  if (named(cause, 'NotAllowedError') || named(cause, 'AbortError')) return new Error('It was stopped, or took too long. Try again.');
  return new Error('This device could not do it. Try again.');
}

export async function addPasskey(password: string): Promise<void> {
  const { data } = await api<Single<Question<PublicKeyCredentialCreationOptionsJSON>>>('/me/passkeys/start', { method: 'POST', body: { password } });
  const credential = await startRegistration({ optionsJSON: { ...data.options, hints: ['client-device'] } }).catch((cause: unknown) => {
    throw plain(cause);
  });
  await api('/me/passkeys/finish', { method: 'POST', body: { question: data.question, credential } });
  remember('on');
}

/** Opens a new session for whoever the device names. */
export async function signInWithPasskey(): Promise<void> {
  const { data } = await api<Single<Question<PublicKeyCredentialRequestOptionsJSON>>>('/auth/passkey/start', { method: 'POST' });
  const credential = await startAuthentication({ optionsJSON: data.options }).catch((cause: unknown) => {
    if (named(cause, 'NotAllowedError') && remembered() !== 'on') throw new Error('Not turned on here yet, or stopped. Sign in with your password first.');
    throw plain(cause);
  });
  await api('/auth/passkey/finish', { method: 'POST', body: { question: data.question, credential } });
  remember('on');
}

/** Without a connection the device checks the person alone. No server learns of it. */
export async function checkOnDevice(): Promise<void> {
  const random = crypto.getRandomValues(new Uint8Array(32));
  const challenge = btoa(String.fromCharCode(...random)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  await startAuthentication({ optionsJSON: { challenge, rpId: window.location.hostname, userVerification: 'required' } }).catch((cause: unknown) => {
    throw plain(cause);
  });
}
