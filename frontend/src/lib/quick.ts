import { platformAuthenticatorIsAvailable } from '@simplewebauthn/browser';
import { useSyncExternalStore } from 'react';
import { api, ApiError, type Single } from './api';
import { setLock } from './lock';
import { addPasskey, AlreadyOn, canUsePasskeys, quickName, signInWithPasskey, stopAsking } from './passkey';
import { dropPinCheck, keepPinCheck } from './pin-offline';

export interface Person {
  id: string;
  name: string;
}

/** Who this device greets, and what opens the app for them. It stays after a sign-out, until "Not me". */
export interface Known extends Person {
  pin: boolean;
  face: boolean;
}

const KEY = 'welcome';
/** Someone who just left does not want to be let in again at once. */
let left = false;
const LATER = { pin: 'later:pin', face: 'later:face' } as const;
type Way = keyof typeof LATER;

const listeners = new Set<() => void>();
let text: string | null | undefined;
let known: Known | undefined;

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(key: string, value?: string) {
  try {
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Without storage the person signs in with the password.
  }
}

/** The same object as long as nothing changed. */
export function knownPerson(): Known | undefined {
  const now = stored(KEY);
  if (now !== text) {
    text = now;
    try {
      known = now ? (JSON.parse(now) as Known) : undefined;
    } catch {
      known = undefined;
    }
  }
  return known;
}

function keep(next?: Known) {
  store(KEY, next && JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

function change(changes: Partial<Known>) {
  const now = knownPerson();
  if (now) keep({ ...now, ...changes });
}

function greet({ id, name }: Person, changes: Partial<Known>) {
  const before = knownPerson();
  keep({ pin: false, face: false, ...(before?.id === id ? before : {}), id, name: name.trim().split(/\s+/)[0] ?? name, ...changes });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const useKnown = (): Known | undefined => useSyncExternalStore(subscribe, knownPerson);

export const canOpenQuickly = (one?: Known): boolean => one !== undefined && (one.pin || one.face);

/** The same rule as the server. */
export function pinProblem(pin: string): string | undefined {
  const easy = new Set(pin).size === 1 || '01234567890'.includes(pin) || '09876543210'.includes(pin);
  return easy ? 'This PIN is too easy to guess' : undefined;
}

/** After "Not me", and after the account is deleted. */
export async function forgetPerson(): Promise<void> {
  await api('/auth/pin/forget', { method: 'POST' });
  await dropPinCheck();
  keep();
  store(LATER.pin);
  store(LATER.face);
  setLock(false);
}

const isPhone = () => window.matchMedia('(pointer: coarse)').matches;

export interface Offer {
  person: Person;
  pin: boolean;
  face: boolean;
}

export const quick = {
  faceName: quickName(),
  /** Whether the fingerprint or face is asked for as soon as the screen shows. */
  askAtOnce: () => !left,
  leave: () => {
    left = true;
  },
  known: () => (canOpenQuickly(knownPerson()) ? knownPerson() : undefined),

  /** What to set up after a sign-in with the password. Phones get a PIN; every device its own fingerprint or face. */
  offer: async (): Promise<Offer> => {
    const { data } = await api<Single<Person>>('/me');
    if (knownPerson() && knownPerson()?.id !== data.id) await forgetPerson();
    // A new password, or another device, may have ended what this one still remembers.
    const [pins, faces] = await Promise.all([api<Single<{ current: boolean }[]>>('/me/pins'), api<Single<unknown[]>>('/me/passkeys')]);
    if (knownPerson()?.pin && !pins.data.some(({ current }) => current)) await quick.pinEnded();
    if (knownPerson()?.face && faces.data.length === 0) quick.faceEnded();
    const now = knownPerson();
    const wants = (way: Way) => !now?.[way] && stored(LATER[way]) === null;
    return {
      person: { id: data.id, name: data.name },
      pin: wants('pin') && isPhone(),
      face: wants('face') && canUsePasskeys() && (await platformAuthenticatorIsAvailable()),
    };
  },
  later: (way: Way) => store(LATER[way], 'yes'),

  setPin: async (person: Person, password: string, pin: string): Promise<void> => {
    await api('/me/pin', { method: 'POST', body: { password, pin } });
    greet(person, { pin: true });
    setLock(true);
    await keepPinCheck(pin);
  },
  turnOnFace: async (person: Person, password: string): Promise<void> => {
    await addPasskey(password).catch((cause: unknown) => {
      // The device already knows this account, which is what the person wanted.
      if (!(cause instanceof AlreadyOn)) throw cause;
    });
    greet(person, { face: true });
    if (isPhone()) setLock(true);
  },

  openWithPin: async (pin: string): Promise<void> => {
    try {
      await api('/auth/pin', { method: 'POST', body: { pin } });
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'pin_removed') await quick.pinEnded();
      throw cause instanceof ApiError && cause.fields.pin ? new Error(cause.fields.pin) : cause;
    }
    await keepPinCheck(pin);
  },
  openWithFace: signInWithPasskey,
  stopFace: stopAsking,

  /** The PIN no longer works on the server. */
  pinEnded: async (): Promise<void> => {
    await dropPinCheck();
    change({ pin: false });
  },
  faceEnded: () => change({ face: false }),
  /** The next sign-in with the password asks for a new PIN. */
  forgotPin: async (): Promise<void> => {
    await api('/auth/pin/forget', { method: 'POST' });
    store(LATER.pin);
    await quick.pinEnded();
  },
  notMe: forgetPerson,
};

export type Quick = typeof quick;
