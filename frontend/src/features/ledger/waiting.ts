import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';
import { toast } from '@/components/ui/toast';
import { useMe } from '@/features/identity/queries';
import { ApiError } from '@/lib/api';
import { isUnreachable, waitingStore, type WaitingItem } from '@/lib/device';
import { ledgerApi, type EntryBody } from './api';
import type { Draft } from './entry';

/** An entry made without a connection. `id` is its client_id, so the server records it once. */
export interface Waiting extends WaitingItem {
  body: EntryBody;
  /** What the form held, for Edit. */
  draft: Draft;
  /** Why the server refused it. It then waits for the person. */
  reason?: string;
}

let list: Waiting[] = [];
const listeners = new Set<() => void>();
async function reload(user: string) {
  list = await waitingStore.all<Waiting>(user).catch(() => []);
  listeners.forEach((listener) => listener());
}

export const useWaiting = (): Waiting[] =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => list,
  );

export async function hold(user: string, body: EntryBody, draft: Draft): Promise<void> {
  const before = list.find(({ id }) => id === body.client_id);
  await waitingStore.put<Waiting>({ id: body.client_id, user, added_at: before?.added_at ?? new Date().toISOString(), body, draft });
  await reload(user);
}

export async function drop(user: string, id: string): Promise<void> {
  if (!list.some((item) => item.id === id)) return;
  await waitingStore.remove(id);
  await reload(user);
}

/** The answer belongs to an earlier try when these differ. */
export const isSameEntry = (saved: { amount: number; fee: number; type: string }, body: EntryBody) =>
  saved.amount === body.amount && saved.fee === body.fee && saved.type === body.type;

async function sendAll(user: string): Promise<number> {
  await reload(user);
  let sent = 0;
  for (const item of list) {
    if (item.reason) continue;
    try {
      const saved = await ledgerApi.record(item.body);
      if (isSameEntry(saved, item.body)) {
        await drop(user, item.id);
        sent++;
        continue;
      }
      await waitingStore.put<Waiting>({ ...item, reason: 'An earlier version was saved. Correct that one below, then remove this.' });
    } catch (error) {
      const later = !(error instanceof ApiError) || isUnreachable(error) || error.status === 401 || error.status === 429 || error.status >= 500;
      if (later) break; // keeps the order for the next try
      await waitingStore.put<Waiting>({ ...item, reason: Object.values(error.fields)[0] ?? error.message });
    }
    await reload(user);
  }
  return sent;
}

/** Sends in the order they were made. Only one tab at a time. */
async function sendWaiting(user: string): Promise<number> {
  if (!('locks' in navigator)) return sendAll(user);
  return navigator.locks.request('send-waiting', { ifAvailable: true }, (lock) => (lock ? sendAll(user) : 0));
}

/** Sends when the app opens, when the connection returns, and now and then while something waits. */
export function useSendWaiting() {
  const { id: user } = useMe();
  const client = useQueryClient();
  useEffect(() => {
    let sending = false;
    const send = async () => {
      if (sending) return;
      sending = true;
      try {
        const sent = await sendWaiting(user);
        if (sent === 0) return;
        toast.success(sent === 1 ? 'The waiting entry is recorded' : `${sent} waiting entries are recorded`);
        await client.invalidateQueries({ queryKey: ['ledger'] });
      } finally {
        sending = false;
      }
    };
    const start = () => void send();
    const look = () => document.visibilityState === 'visible' && start();
    start();
    const timer = setInterval(() => list.some(({ reason }) => !reason) && start(), 30_000);
    window.addEventListener('online', start);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', start);
      document.removeEventListener('visibilitychange', look);
      list = [];
    };
  }, [client, user]);
}
