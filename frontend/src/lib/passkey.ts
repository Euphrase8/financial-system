import {
  WebAuthnAbortService,
  browserSupportsWebAuthn,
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

/** Takes back a question that is still open, for example after the PIN was typed. */
export const stopAsking = (): void => WebAuthnAbortService.cancelCeremony();

/** What the person calls it on this device. */
export function quickName(): string {
  const { userAgent, maxTouchPoints } = navigator;
  // An iPad says that it is a Mac, but a Mac has no touch screen.
  if (/iPhone|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'Face ID or Touch ID';
  if (/Macintosh/.test(userAgent)) return 'Touch ID';
  return /Windows NT/.test(userAgent) ? 'Windows Hello' : 'fingerprint or face';
}

/** Not a failure: the device keeps a passkey of this account already. */
export class AlreadyOn extends Error {}

const named = (cause: unknown, name: string) => cause instanceof Error && (cause.name === name || (cause.cause instanceof Error && cause.cause.name === name));

/** The browser's own messages are technical. */
function plain(cause: unknown): Error {
  if (named(cause, 'InvalidStateError')) return new AlreadyOn('It is already on for this device');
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
}

/** Opens a new session for whoever the device names. */
export async function signInWithPasskey(): Promise<void> {
  const { data } = await api<Single<Question<PublicKeyCredentialRequestOptionsJSON>>>('/auth/passkey/start', { method: 'POST' });
  const credential = await startAuthentication({ optionsJSON: data.options }).catch((cause: unknown) => {
    throw plain(cause);
  });
  await api('/auth/passkey/finish', { method: 'POST', body: { question: data.question, credential } });
}

/** Without a connection the device checks the person alone. No server learns of it. */
export async function checkOnDevice(): Promise<void> {
  const random = crypto.getRandomValues(new Uint8Array(32));
  const challenge = btoa(String.fromCharCode(...random)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  await startAuthentication({ optionsJSON: { challenge, rpId: window.location.hostname, userVerification: 'required' } }).catch((cause: unknown) => {
    throw plain(cause);
  });
}
