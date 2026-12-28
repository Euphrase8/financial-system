/**
 * Lets the PIN open the lock without a connection. The key cannot be read out of the browser, and
 * the PIN itself is never stored. Like the lock, it guards the screen; the server checks every sign-in.
 */
const NAME = 'money-pin';
const STORE = 'pin';
const TRIES = 5;

interface Check {
  key: CryptoKey;
  sum: ArrayBuffer;
  failed: number;
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('The device storage is closed'));
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = transaction.onerror = () => reject(transaction.error ?? new Error('The device storage is full'));
    });
  } finally {
    database.close();
  }
}

const bytes = (pin: string) => new TextEncoder().encode(pin);

/** After the server accepted the PIN. Without storage only offline use is lost. */
export async function keepPinCheck(pin: string): Promise<void> {
  try {
    const key = await crypto.subtle.generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    const sum = await crypto.subtle.sign('HMAC', key, bytes(pin));
    await run('readwrite', (store) => store.put({ key, sum, failed: 0 } satisfies Check, STORE));
  } catch {
    // The PIN then needs a connection.
  }
}

export async function dropPinCheck(): Promise<void> {
  await run('readwrite', (store) => store.clear()).catch(() => undefined);
}

export async function checkPinOffline(pin: string): Promise<void> {
  const kept = await run<Check | undefined>('readonly', (store) => store.get(STORE) as IDBRequest<Check | undefined>).catch(() => undefined);
  if (!kept) throw new Error('No connection. Connect to the internet and try again.');
  if (kept.failed >= TRIES) throw new Error('Too many wrong PINs. Connect to the internet and try again.');
  // Counted first, so closing the app does not give the try back.
  await run('readwrite', (store) => store.put({ ...kept, failed: kept.failed + 1 }, STORE));
  if (!(await crypto.subtle.verify('HMAC', kept.key, kept.sum, bytes(pin)))) throw new Error('Wrong PIN. Try again.');
  await run('readwrite', (store) => store.put({ ...kept, failed: 0 }, STORE));
}
