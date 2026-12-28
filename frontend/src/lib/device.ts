import { useSyncExternalStore } from 'react';
import { ApiError } from './api';

/**
 * What stays on this device: answers that the Add form needs without a connection, and
 * entries that wait to be sent. Sign-out removes both.
 */
const NAME = 'money-device';
type Store = 'kept' | 'waiting';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('kept');
      request.result.createObjectStore('waiting');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('The device storage is closed'));
  });
}

/** Resolves when the write is really stored, not only accepted. */
async function run<T>(store: Store, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(store, mode);
      const request = work(transaction.objectStore(store));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = transaction.onerror = () => reject(transaction.error ?? new Error('The device storage is full'));
    });
  } finally {
    database.close();
  }
}

/** The request may or may not have arrived. Sending it again with the same client_id is safe. */
export const isUnreachable = (error: unknown): boolean => error instanceof ApiError && [0, 502, 503, 504].includes(error.status);

interface Kept {
  value: unknown;
  at: string;
}

const since = new Map<string, string>();
const listeners = new Set<() => void>();
function markKept(name: string, at?: string) {
  if (since.get(name) === at) return;
  if (at) since.set(name, at);
  else since.delete(name);
  listeners.forEach((listener) => listener());
}

/** Loads from the server. Without a connection, gives the last answer that this device has seen. */
export async function orKept<T>(name: string, load: () => Promise<T>): Promise<T> {
  try {
    const value = await load();
    // Without storage only offline use is lost.
    await run('kept', 'readwrite', (store) => store.put({ value, at: new Date().toISOString() } satisfies Kept, name)).catch(() => undefined);
    markKept(name);
    return value;
  } catch (error) {
    if (!isUnreachable(error)) throw error;
    const kept = await run<Kept | undefined>('kept', 'readonly', (store) => store.get(name) as IDBRequest<Kept | undefined>).catch(() => undefined);
    if (!kept) throw error;
    markKept(name, kept.at);
    return kept.value as T;
  }
}

/** When the answer on screen was last fresh. Undefined while it still is. */
export const useKeptAt = (name: string): string | undefined =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => since.get(name),
  );

export async function forgetKept(): Promise<void> {
  since.clear();
  await run('kept', 'readwrite', (store) => store.clear()).catch(() => undefined);
}

export interface WaitingItem {
  id: string;
  /** Another person on the same device must never send it. */
  user: string;
  added_at: string;
}

export const waitingStore = {
  all: async <T extends WaitingItem>(user: string): Promise<T[]> => {
    const items = await run<T[]>('waiting', 'readonly', (store) => store.getAll() as IDBRequest<T[]>);
    return items.filter((item) => item.user === user).sort((a, b) => a.added_at.localeCompare(b.added_at));
  },
  put: <T extends WaitingItem>(item: T) => run('waiting', 'readwrite', (store) => store.put(item, item.id)),
  remove: (id: string) => run('waiting', 'readwrite', (store) => store.delete(id)),
};

/** Choices about the look of this device. They say nothing about the person. */
const harmless = new Set(['theme', 'sidebar:collapsed', 'hide-amounts']);

/** After sign-out nothing personal stays: no answers, no waiting entries, no last used accounts. */
export async function forgetDevice(user: string): Promise<void> {
  await forgetKept();
  const waiting = await waitingStore.all(user).catch(() => []);
  for (const { id } of waiting) await waitingStore.remove(id);
  try {
    // The greeting with its PIN stays until the person says "Not me", and the lock with it.
    const greeting = localStorage.getItem('welcome') === null ? [] : ['welcome', 'lock'];
    for (const key of Object.keys(localStorage)) {
      if (!harmless.has(key) && !key.startsWith('later:') && !greeting.includes(key)) localStorage.removeItem(key);
    }
  } catch {
    // Storage that is blocked holds nothing.
  }
}
